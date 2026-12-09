package com.resiliencetechlabs.nearby.data

import android.content.Context
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import java.text.Normalizer

data class Category(val id: String, val name: String, val icon: String, val group: String, val mobile: Boolean, val words: List<String>, val custom: Boolean = false)
data class Group(val id: String, val name: String, val icon: String)

/**
 * The 193 categories shared with the website (assets/catalog.json, made from shared/categories.js),
 * plus the admin's changes from the server: renamed, re-iconed, hidden and extra categories.
 */
object Catalog {
    var groups: List<Group> = emptyList(); private set
    private var base: List<Category> = emptyList()
    var all: List<Category> = emptyList(); private set
    private var byId: Map<String, Category> = emptyMap()
    private var overrides: Map<String, JsonObject> = emptyMap()
    internal var raw: JsonObject = JsonObject(emptyMap()); private set

    fun load(ctx: Context) {
        if (base.isNotEmpty()) return
        raw = json.parseToJsonElement(ctx.assets.open("catalog.json").bufferedReader().use { it.readText() }).jsonObject
        groups = raw.arr("groups").objects().map { Group(it.s("id"), it.s("name"), it.s("icon")) }
        base = raw.arr("categories").objects().map { Category(it.s("id"), it.s("name"), it.s("icon"), it.s("group"), it.bool("mobile"), it.arr("words").strings()) }
        rebuild(emptyList())
    }

    /** Applies the admin's category settings ({ overrides: {...}, custom: [...] }). */
    fun applySettings(cats: JsonObject?) {
        overrides = cats.obj("overrides")?.mapNotNull { (k, v) -> (v as? JsonObject)?.let { k to it } }?.toMap() ?: emptyMap()
        val custom = cats.arr("custom").objects().map { Category(it.s("id"), it.s("name"), it.str("icon") ?: "📍", it.str("group") ?: "services", it.bool("mobile"), it.arr("words").strings(), custom = true) }
        rebuild(custom)
    }

    private fun rebuild(custom: List<Category>) {
        all = base + custom.filter { c -> base.none { it.id == c.id } }
        byId = all.associateBy { it.id }
    }

    operator fun get(id: String?): Category? = id?.let { byId[it] }
    fun isHidden(id: String) = overrides[id].bool("hidden")
    fun icon(id: String?): String = overrides[id ?: ""].str("icon") ?: byId[id ?: ""]?.icon ?: "📍"
    /** Admin name first, then the country's local name, then the default name. */
    fun name(id: String?, country: CountryProfile? = null): String {
        if (id == null) return ""
        return overrides[id].str("name") ?: country?.names?.get(id) ?: byId[id]?.name ?: id
    }
    fun visible(): List<Category> = all.filter { !isHidden(it.id) }
    fun inGroup(g: String) = visible().filter { it.group == g }

    private fun norm(t: String) = Normalizer.normalize(t.lowercase().trim(), Normalizer.Form.NFKD).replace(Regex("\\p{M}+"), "")

    /** Categories matching typed text in any supported language (best first). */
    fun match(q: String, country: CountryProfile? = null): List<Category> {
        val s = norm(q); if (s.isEmpty()) return emptyList()
        val words = s.split(Regex("\\s+"))
        fun hit(w0: String): Boolean {
            val w = norm(w0)
            return w == s || (s.length >= 3 && w.split(' ').any { it.startsWith(s) }) || words.any { it == w || (w.length >= 4 && it.startsWith(w)) }
        }
        return visible().mapNotNull { c ->
            val names = listOf(c.name, name(c.id, country), c.id.replace('-', ' ')).map { norm(it) }.filter { it.isNotEmpty() }
            val score = when {
                names.any { it.startsWith(s) } -> 3
                s.length >= 3 && names.any { n -> n.split(' ').any { it.startsWith(s) } } -> 2
                c.words.any { hit(it) } -> 1
                else -> 0
            }
            if (score > 0) score to c else null
        }.sortedByDescending { it.first }.map { it.second }
    }
}
