package com.resiliencetechlabs.nearby.data

import java.util.Calendar
import java.util.Currency
import java.util.Locale

/** Everything the app changes for one country: names of services, currency, units, clock, week start. */
data class CountryProfile(
    val cc: String, val name: String, val flag: String, val region: String, val currency: String, val symbol: String,
    val miles: Boolean, val hour12: Boolean, val firstDay: Int, val names: Map<String, String>, val popular: List<String>,
)

object Countries {
    private val cache = HashMap<String, CountryProfile>()
    val codes: List<String> get() = Catalog.raw.obj("currency")?.keys?.sorted() ?: emptyList()

    fun isCountry(cc: String?) = !cc.isNullOrBlank() && Catalog.raw.obj("currency")?.containsKey(cc.uppercase()) == true
    fun flag(cc: String): String = if (cc.length == 2) cc.uppercase().map { String(Character.toChars(0x1F1A5 + it.code)) }.joinToString("") else "🌍"
    fun displayName(cc: String): String = if (cc.isBlank()) "Worldwide" else Locale("", cc).getDisplayCountry(Locale.ENGLISH).ifBlank { cc }

    private fun region(cc: String): String {
        val r = Catalog.raw.obj("regions")
        for (key in listOf("southAsia", "gulf", "northAmerica", "uk")) if (r.arr(key).strings().contains(cc)) return key
        return "world"
    }

    private fun localeFor(cc: String): Locale = Locale.getAvailableLocales().firstOrNull { it.country == cc && it.variant.isEmpty() && it.language != "en" }
        ?: Locale.getAvailableLocales().firstOrNull { it.country == cc } ?: Locale("en", cc)

    fun profile(code: String?): CountryProfile {
        val cc = if (isCountry(code)) code!!.uppercase() else ""
        cache[cc]?.let { return it }
        val reg = if (cc.isEmpty()) "world" else region(cc)
        val cur = Catalog.raw.obj("currency").str(cc) ?: "USD"
        val loc = if (cc.isEmpty()) Locale.US else localeFor(cc)
        val symbol = runCatching { Currency.getInstance(cur).getSymbol(Locale("en", cc.ifEmpty { "US" })) }.getOrDefault("$").let { if (it == cur && cur == "PKR") "Rs" else it }
        val hour12 = runCatching {
            val p = (java.text.DateFormat.getTimeInstance(java.text.DateFormat.SHORT, loc) as java.text.SimpleDateFormat).toPattern()
            p.contains('h') || p.contains('a')
        }.getOrDefault(true)
        val firstDay = runCatching { Calendar.getInstance(loc).firstDayOfWeek }.getOrDefault(Calendar.MONDAY)
        val names = Catalog.raw.obj("names").obj(reg)?.mapValues { (_, v) -> (v as? kotlinx.serialization.json.JsonPrimitive)?.content ?: "" } ?: emptyMap()
        val popular = Catalog.raw.obj("popular").arr(if (Catalog.raw.obj("popular")?.containsKey(reg) == true) reg else "world").strings()
        return CountryProfile(cc, displayName(cc), flag(cc), reg, cur, symbol, Catalog.raw.arr("miles").strings().contains(cc), hour12, firstDay, names, popular).also { cache[cc] = it }
    }
}
