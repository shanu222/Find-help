package com.resiliencetechlabs.nearby.data

import android.util.Base64
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.serialization.json.JsonObject
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

fun distanceKm(aLat: Double, aLng: Double, bLat: Double, bLng: Double): Double {
    val r = 6371.0; fun rad(d: Double) = d * Math.PI / 180
    val dLat = rad(bLat - aLat); val dLng = rad(bLng - aLng)
    val h = sin(dLat / 2).let { it * it } + cos(rad(aLat)) * cos(rad(bLat)) * sin(dLng / 2).let { it * it }
    return 2 * r * asin(min(1.0, sqrt(h)))
}

/** All calls to the Nearby server, in one place. */
object Repo {
    var mapBusy = false; private set

    /** Listings added on Nearby plus public map places, without duplicates, best first. */
    suspend fun nearby(lat: Double, lng: Double, cat: String? = null, q: String = "", radiusKm: Double = 10.0, withMap: Boolean = true): List<Place> = coroutineScope {
        val qs = buildString { append("lat=$lat&lng=$lng&radius=$radiusKm"); if (cat != null) append("&cat=${enc(cat)}"); if (q.isNotBlank()) append("&q=${enc(q)}") }
        val own = async { Api.get("/api/nearby?$qs").arr("results").objects().map { Place.from(it) } }
        val pub = async {
            if (!withMap || q.isNotBlank() || !AppState.config.value.feature("mapListings")) emptyList() else {
                val url = "/api/places?lat=$lat&lng=$lng&lang=${AppState.lang()}" + (cat?.let { "&cat=${enc(it)}&radius=${minOf(radiusKm, 8.0)}" } ?: "")
                val j = runCatching { Api.get(url, slow = true) }.recoverCatching { kotlinx.coroutines.delay(1500); Api.get(url, slow = true) }.getOrNull()
                mapBusy = j == null || j.bool("unavailable")
                j?.arr("results")?.objects()?.map { Place.from(it).let { p -> p.copy(distance = p.distance ?: distanceKm(lat, lng, p.lat, p.lng)) } } ?: emptyList()
            }
        }
        val mine = own.await(); val osm = pub.await()
        val out = mine.toMutableList()
        for (p in osm) if (mine.none { it.name.equals(p.name, true) && distanceKm(it.lat, it.lng, p.lat, p.lng) < 0.2 }) out += p
        fun boost(x: Place) = (if (x.own) 0.25 else 0.0) + (if (x.featured) 0.5 else 0.0) + (if (x.available) 0.3 else 0.0)
        out.sortedBy { (it.distance ?: 99.0) - boost(it) }.also { AppState.remember(it) }
    }

    suspend fun place(id: String): Pair<Place, List<Review>> {
        val j = Api.get("/api/businesses/$id")
        return Place.from(j.obj("business")!!) to j.arr("reviews").objects().map { Review.from(it) }
    }
    suspend fun review(id: String, rating: Int, text: String) = Api.post("/api/businesses/$id/reviews", jsonOf("rating" to rating, "text" to text))
    suspend fun report(id: String, reason: String) = Api.post("/api/businesses/$id/report", jsonOf("reason" to reason))
    suspend fun mine(): List<Place> = Api.get("/api/businesses/mine").arr("results").objects().map { Place.from(it) }
    suspend fun saveListing(id: String?, body: JsonObject): Place =
        Place.from((if (id == null) Api.post("/api/businesses", body) else Api.patch("/api/businesses/$id", body)).obj("business")!!)
    suspend fun setStatus(id: String, status: String) = Api.patch("/api/businesses/$id", jsonOf("status" to status))
    suspend fun setAvailable(id: String, hours: Int) = Place.from(Api.patch("/api/businesses/$id", jsonOf("available_hours" to hours)).obj("business")!!)
    suspend fun deleteListing(id: String) = Api.delete("/api/businesses/$id")

    suspend fun geocode(q: String, near: Loc?): List<GeoResult> =
        Api.get("/api/geocode?q=${enc(q)}&lang=${AppState.lang()}" + (near?.let { "&lat=${it.lat}&lng=${it.lng}" } ?: "")).arr("results").objects().map { GeoResult.from(it) }
    suspend fun reverse(lat: Double, lng: Double): JsonObject = Api.get("/api/reverse?lat=$lat&lng=$lng&lang=${AppState.lang()}")

    // ---- AI ----
    suspend fun askAi(text: String, photo: ByteArray?): AiAnswer {
        val body = jsonOf("q" to text, "country" to AppState.country.value.cc, "lang" to AppState.lang(),
            "image" to photo?.let { mapOf("data" to Base64.encodeToString(it, Base64.NO_WRAP)) })
        return AiAnswer.from(Api.post("/api/ai/search", body))
    }
    suspend fun aiDescribe(name: String, category: String, kind: String, notes: String): String =
        Api.post("/api/ai/describe", jsonOf("name" to name, "category" to category, "kind" to kind, "notes" to notes)).s("text")

    // ---- requests ----
    suspend fun myRequests() = Api.get("/api/requests/mine").arr("results").objects().map { HelpRequest.from(it) }
    suspend fun jobs(): Pair<List<HelpRequest>, Int> { val j = Api.get("/api/requests/nearby"); return j.arr("results").objects().map { HelpRequest.from(it) } to j.arr("businesses").size }
    suspend fun postRequest(body: JsonObject): Int = Api.post("/api/requests", body).int("pros") ?: 0
    suspend fun setRequestStatus(id: String, status: String) = Api.patch("/api/requests/$id", jsonOf("status" to status))
    suspend fun deleteRequest(id: String) = Api.delete("/api/requests/$id")
    suspend fun reply(id: String, businessId: String, message: String, price: String) = Api.post("/api/requests/$id/replies", jsonOf("business_id" to businessId, "message" to message, "price" to price))

    // ---- account ----
    private suspend fun session(j: JsonObject): User { val u = User.from(j.obj("user")!!); AppState.setSession(j.s("token"), u); AppState.refreshCounts(); return u }
    suspend fun login(email: String, password: String) = session(Api.post("/api/auth/login", jsonOf("email" to email, "password" to password)))
    suspend fun register(name: String, email: String, password: String, phone: String): Pair<User, Boolean> {
        val j = Api.post("/api/auth/register", jsonOf("name" to name, "email" to email, "password" to password, "phone" to phone, "country" to AppState.country.value.cc))
        return session(j) to j.bool("codeSent")
    }
    suspend fun googleLogin(googleIdToken: String) = session(Api.post("/api/auth/google", jsonOf("googleIdToken" to googleIdToken, "country" to AppState.country.value.cc)))
    suspend fun sendVerifyCode() = Api.post("/api/auth/verify/send")
    suspend fun verify(code: String): User { val u = User.from(Api.post("/api/auth/verify", jsonOf("code" to code)).obj("user")!!); AppState.setSession(Api.token, u); return u }
    suspend fun sendReset(email: String) = Api.post("/api/auth/reset/send", jsonOf("email" to email))
    suspend fun reset(email: String, code: String, password: String) = session(Api.post("/api/auth/reset", jsonOf("email" to email, "code" to code, "password" to password)))
    suspend fun updateProfile(name: String, phone: String): User {
        val u = User.from(Api.patch("/api/me", jsonOf("name" to name, "phone" to phone, "country" to AppState.country.value.cc)).obj("user")!!)
        AppState.setSession(Api.token, u); return u
    }
    suspend fun deleteAccount() { Api.delete("/api/me"); AppState.setSession(null, null) }
}
