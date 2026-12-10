package com.resiliencetechlabs.nearby.data

import android.annotation.SuppressLint
import android.content.Context
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import java.util.Locale
import kotlin.math.roundToInt

private val Context.store by preferencesDataStore("nearby")

data class Loc(val lat: Double, val lng: Double, val label: String)

/** Live settings from the admin panel (/api/config), with safe defaults. */
data class AppConfig(val settings: JsonObject = JsonObject(emptyMap()), val ai: JsonObject = JsonObject(emptyMap()), val auth: JsonObject = JsonObject(emptyMap())) {
    val appName get() = settings.str("appName")?.ifBlank { null } ?: "Nearby"
    val tagline get() = settings.str("tagline") ?: "Find anything near you"
    val heroTitle get() = settings.str("heroTitle") ?: "Find anything"
    val heroHighlight get() = settings.str("heroHighlight") ?: "near you"
    val heroText get() = settings.str("heroText") ?: "Electricians, plumbers, hotels, car washes, clinics and more."
    val brandColor: Long get() = settings.str("brandColor")?.takeIf { Regex("^#[0-9a-fA-F]{6}$").matches(it) }?.let { 0xFF000000 or it.drop(1).toLong(16) } ?: 0xFF0B8F6C
    val contactEmail get() = settings.str("contactEmail") ?: "shahnawaz@sustainablesolution360.com"
    val whatsappGreeting get() = settings.str("whatsappGreeting") ?: "Hello! I found {name} on {app}."
    fun feature(k: String, default: Boolean = true): Boolean = settings.obj("features")?.let { f -> if (f.containsKey(k)) f.bool(k) else default } ?: default
    fun limit(k: String, default: Int): Int = settings.obj("limits").int(k) ?: default
    val bannerOn get() = settings.obj("banner").bool("on") && settings.obj("banner").s("text").isNotBlank()
    val bannerText get() = settings.obj("banner").s("text")
    val bannerLink get() = settings.obj("banner").s("link")
    val maintenance get() = settings.obj("maintenance").bool("on")
    val maintenanceText get() = settings.obj("maintenance").s("text")
    val popular get() = settings.arr("popular").strings()
    fun page(which: String) = settings.obj("pages").s(which)
    val tileUrl get() = settings.obj("map").s("tileUrl")
    val tileAttribution get() = settings.obj("map").s("attribution")
    // ---- Google AdMob (Admin → App & branding → Ads in the Android app) ----
    private val ads get() = settings.obj("ads")
    val adsOn get() = settings.obj("ads")?.let { if (it.containsKey("enabled")) it.bool("enabled") else true } ?: true
    val adsTest get() = ads.bool("testMode")
    val adBanner get() = ads.str("bannerId") ?: "ca-app-pub-3753880887983252/9329546636"
    val adNative get() = ads.str("nativeId") ?: "ca-app-pub-3753880887983252/6474931395"
    val adInterstitial get() = ads.str("interstitialId") ?: "ca-app-pub-3753880887983252/2133582896"
    val adNativeEvery get() = ads.int("nativeEvery") ?: 6
    val adInterstitialMinutes get() = ads.int("interstitialMinutes") ?: 5
    val aiSearch get() = ai.bool("search")
    val aiWrite get() = ai.bool("write")
    val aiPhotos get() = ai.bool("photos")
    val googleSignIn get() = auth.bool("google")
    val verifyEmail get() = auth.bool("verify")
    val canReset get() = auth.bool("reset")
}

@SuppressLint("StaticFieldLeak")
object AppState {
    lateinit var ctx: Context; private set
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    private val K = object {
        val token = stringPreferencesKey("token"); val user = stringPreferencesKey("user"); val loc = stringPreferencesKey("loc")
        val country = stringPreferencesKey("country"); val countrySource = stringPreferencesKey("countrySource"); val units = stringPreferencesKey("units")
        val theme = stringPreferencesKey("theme"); val saved = stringPreferencesKey("saved"); val viewed = stringPreferencesKey("viewed")
        val config = stringPreferencesKey("config"); val onboarded = stringPreferencesKey("onboarded"); val recent = stringPreferencesKey("recent")
    }

    val user = MutableStateFlow<User?>(null)
    val config = MutableStateFlow(AppConfig())
    val location = MutableStateFlow<Loc?>(null)
    val country = MutableStateFlow(Countries.profile(""))
    val units = MutableStateFlow("auto")
    val theme = MutableStateFlow("auto")
    val saved = MutableStateFlow<List<Place>>(emptyList())
    val viewed = MutableStateFlow<List<Place>>(emptyList())
    val recent = MutableStateFlow<List<String>>(emptyList())
    val counts = MutableStateFlow(0 to 0) // new replies, new jobs
    val onboarded = MutableStateFlow(true)
    val ready = MutableStateFlow(false)
    val messages = MutableStateFlow<String?>(null)
    private var countrySource = ""

    /** Places seen recently, so map places (which have no server page) can be opened by id. */
    val items = HashMap<String, Place>()
    fun remember(list: List<Place>) { list.forEach { items[it.id] = it } }

    fun toast(msg: String) { messages.value = msg }

    fun init(context: Context) {
        ctx = context.applicationContext
        Catalog.load(ctx)
        scope.launch {
            val p = ctx.store.data.first()
            p[K.token]?.let { Api.token = it }
            p[K.user]?.let { runCatching { user.value = User.from(json.parseToJsonElement(it).jsonObject) } }
            p[K.loc]?.let { runCatching { val o = json.parseToJsonElement(it).jsonObject; location.value = Loc(o.dbl("lat")!!, o.dbl("lng")!!, o.s("label")) } }
            countrySource = p[K.countrySource] ?: ""
            country.value = Countries.profile(p[K.country] ?: localeCountry())
            units.value = p[K.units] ?: "auto"; theme.value = p[K.theme] ?: "auto"
            saved.value = readPlaces(p[K.saved]); viewed.value = readPlaces(p[K.viewed])
            recent.value = p[K.recent]?.let { runCatching { json.parseToJsonElement(it).jsonArray.strings() }.getOrNull() } ?: emptyList()
            onboarded.value = p[K.onboarded] == "1"
            p[K.config]?.let { runCatching { applyConfig(json.parseToJsonElement(it).jsonObject) } }
            ready.value = true
            Api.onSignedOut = { scope.launch { setSession(null, null) } }
            loadConfig(); refreshMe(); refreshCounts()
        }
    }

    private fun readPlaces(s: String?): List<Place> = s?.let { runCatching { json.parseToJsonElement(it).jsonArray.objects().map { o -> Place.from(o) } }.getOrNull() } ?: emptyList()
    private suspend fun put(k: Preferences.Key<String>, v: String?) { ctx.store.edit { if (v == null) it.remove(k) else it[k] = v } }

    private fun localeCountry(): String = Locale.getDefault().country.takeIf { Countries.isCountry(it) } ?: ""

    // ---------- live settings ----------
    private fun applyConfig(o: JsonObject) {
        val c = AppConfig(o.obj("settings") ?: JsonObject(emptyMap()), o.obj("ai") ?: JsonObject(emptyMap()), o.obj("auth") ?: JsonObject(emptyMap()))
        Catalog.applySettings(c.settings.obj("categories"))
        config.value = c
    }
    fun loadConfig() = scope.launch {
        runCatching { Api.get("/api/config") }.onSuccess { applyConfig(it); put(K.config, it.toString()) }
    }

    // ---------- account ----------
    fun signedIn() = Api.token != null && user.value != null
    suspend fun setSession(token: String?, u: User?) {
        Api.token = token; user.value = u
        put(K.token, token); put(K.user, u?.toJson()?.toString())
        if (u == null) counts.value = 0 to 0
    }
    fun refreshMe() = scope.launch {
        if (Api.token == null) return@launch
        runCatching { Api.get("/api/me") }.onSuccess { j -> j.obj("user")?.let { val u = User.from(it); user.value = u; put(K.user, u.toJson().toString()) } }
    }
    fun refreshCounts() = scope.launch {
        if (Api.token == null) { counts.value = 0 to 0; return@launch }
        runCatching { Api.get("/api/requests/counts") }.onSuccess { counts.value = (it.int("replies") ?: 0) to (it.int("jobs") ?: 0) }
    }
    fun needsVerify(): Boolean = config.value.verifyEmail && user.value?.let { !it.emailVerified && !it.isAdmin } == true
    suspend fun signOut() { runCatching { Api.post("/api/auth/logout") }; setSession(null, null) }

    // ---------- location + country ----------
    suspend fun setLocation(lat: Double, lng: Double, label: String, countryCode: String? = null) {
        location.value = Loc(lat, lng, label)
        put(K.loc, jsonOf("lat" to lat, "lng" to lng, "label" to label).toString())
        if (countryCode != null && Countries.isCountry(countryCode)) setCountry(countryCode, "location")
    }
    suspend fun setCountry(cc: String, source: String) {
        if (!Countries.isCountry(cc)) return
        if (source == "guess" && countrySource.isNotEmpty() && countrySource != "guess") return
        val changed = cc.uppercase() != country.value.cc
        country.value = Countries.profile(cc); countrySource = source
        put(K.country, cc.uppercase()); put(K.countrySource, source)
        if (changed && source == "location") toast("${country.value.flag} Showing ${country.value.name}")
    }
    suspend fun setUnits(u: String) { units.value = u; put(K.units, u) }
    suspend fun setTheme(t: String) { theme.value = t; put(K.theme, t) }
    suspend fun finishOnboarding() { onboarded.value = true; put(K.onboarded, "1") }

    @SuppressLint("MissingPermission")
    suspend fun locateNow(): Loc {
        val lm = ctx.getSystemService(android.content.Context.LOCATION_SERVICE) as android.location.LocationManager
        if (!androidx.core.location.LocationManagerCompat.isLocationEnabled(lm))
            throw ApiException("Location is turned off on your phone. Turn it on, or search your area instead.")
        val client = LocationServices.getFusedLocationProviderClient(ctx)
        val last = runCatching { client.lastLocation.await() }.getOrNull()
        val fresh = last?.takeIf { System.currentTimeMillis() - it.time < 10 * 60_000 }
        val l = fresh ?: runCatching {
            kotlinx.coroutines.withTimeoutOrNull(25_000) {
                client.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, CancellationTokenSource().token).await()
            }
        }.getOrNull() ?: last
            ?: throw ApiException("Couldn't get a GPS fix. Step outside or near a window, or search your area instead.")
        setLocation(l.latitude, l.longitude, "Current location")
        scope.launch {
            runCatching { Api.get("/api/reverse?lat=${l.latitude}&lng=${l.longitude}&lang=${lang()}") }.onSuccess { r ->
                if (location.value?.lat == l.latitude) setLocation(l.latitude, l.longitude, r.s("label").ifBlank { "Current location" }, r.str("country"))
            }
        }
        return location.value!!
    }
    fun lang(): String = Locale.getDefault().language.take(2).ifBlank { "en" }

    // ---------- units ----------
    fun miles(): Boolean = when (units.value) { "mi" -> true; "km" -> false; else -> country.value.miles }
    fun distText(km: Double?): String {
        if (km == null) return ""
        return if (miles()) { val mi = km / 1.609344; if (mi < 0.1) "${(km * 3280.84).roundToInt()} ft" else if (mi < 10) "%.1f mi".format(mi) else "${mi.roundToInt()} mi" }
        else if (km < 1) "${(km * 1000).roundToInt()} m" else if (km < 10) "%.1f km".format(km) else "${km.roundToInt()} km"
    }
    fun rangeText(km: Double): String = if (miles()) "${maxOf(1, (km / 1.609344).roundToInt())} mi" else "${km.roundToInt()} km"
    fun radiusSteps(): List<Pair<Double, String>> = if (miles()) listOf(1, 2, 5, 10, 15).map { it * 1.609344 to "$it mi" } else listOf(1, 3, 5, 10, 25).map { it.toDouble() to "$it km" }
    fun priceLabels(): List<String> { val s = country.value.symbol; val one = s.length == 1
        return listOf("", "$s Budget", "${if (one) s.repeat(2) else s} Moderate", "${if (one) s.repeat(3) else s} Premium") }

    // ---------- saved / viewed / recent searches ----------
    fun isSaved(id: String) = saved.value.any { it.id == id }
    fun toggleSave(p: Place) = scope.launch {
        saved.value = if (isSaved(p.id)) saved.value.filter { it.id != p.id } else listOf(p.copy(distance = null)) + saved.value
        put(K.saved, JsonArray(saved.value.map { it.toJson() }).toString())
        toast(if (isSaved(p.id)) "Saved" else "Removed from saved")
    }
    fun addViewed(p: Place) = scope.launch {
        viewed.value = (listOf(p.copy(distance = null)) + viewed.value.filter { it.id != p.id }).take(12)
        put(K.viewed, JsonArray(viewed.value.map { it.toJson() }).toString())
    }
    fun addRecent(q: String) = scope.launch {
        val t = q.trim(); if (t.length < 2) return@launch
        recent.value = (listOf(t) + recent.value.filter { !it.equals(t, true) }).take(8)
        put(K.recent, JsonArray(recent.value.map { toJson(it) }).toString())
    }
}
