package com.resiliencetechlabs.nearby.data

import kotlinx.serialization.json.JsonObject

/** A place: a listing added on Nearby (source "nearby") or a public map place (source "osm"). */
data class Place(
    val id: String,
    val source: String,
    val name: String,
    val category: String,
    val lat: Double,
    val lng: Double,
    val phone: String? = null,
    val whatsapp: String? = null,
    val website: String? = null,
    val address: String = "",
    val city: String = "",
    val country: String = "",
    val tz: String? = null,
    val description: String = "",
    val kind: String = "shop",
    val serviceKm: Double? = null,
    val hours: JsonObject? = null,
    val hoursText: String? = null,
    val priceLevel: Int? = null,
    val photos: List<String> = emptyList(),
    val rating: Double? = null,
    val reviews: Int = 0,
    val status: String = "active",
    val verified: Boolean = false,
    val featured: Boolean = false,
    val available: Boolean = false,
    val mine: Boolean = false,
    val views: Int? = null,
    val distance: Double? = null,
) {
    val own get() = source == "nearby"
    val isWorker get() = kind == "worker"

    fun toJson(): JsonObject = jsonOf(
        "id" to id, "source" to source, "name" to name, "category" to category, "lat" to lat, "lng" to lng,
        "phone" to phone, "whatsapp" to whatsapp, "website" to website, "address" to address, "city" to city,
        "country" to country, "tz" to tz, "description" to description, "kind" to kind, "service_km" to serviceKm,
        "hours" to hours, "hoursText" to hoursText, "price_level" to priceLevel, "photos" to photos,
        "rating" to rating, "reviews" to reviews, "status" to status, "verified" to verified, "featured" to featured,
        "available" to available,
    )

    companion object {
        fun from(o: JsonObject): Place = Place(
            id = o.s("id"), source = o.str("source") ?: "nearby", name = o.s("name"), category = o.s("category"),
            lat = o.dbl("lat") ?: 0.0, lng = o.dbl("lng") ?: 0.0,
            phone = o.str("phone")?.takeIf { it.isNotBlank() }, whatsapp = o.str("whatsapp")?.takeIf { it.isNotBlank() },
            website = o.str("website")?.takeIf { it.isNotBlank() }, address = o.s("address"), city = o.s("city"),
            country = o.s("country"), tz = o.str("tz"), description = o.s("description"), kind = o.str("kind") ?: "shop",
            serviceKm = o.dbl("service_km"), hours = o.obj("hours"), hoursText = o.str("hoursText"),
            priceLevel = o.int("price_level"), photos = o.arr("photos").strings(), rating = o.dbl("rating"),
            reviews = o.int("reviews") ?: 0, status = o.str("status") ?: "active", verified = o.bool("verified"),
            featured = o.bool("featured"), available = o.bool("available"), mine = o.bool("mine"),
            views = o.int("views"), distance = o.dbl("distance"),
        )
    }
}

data class User(
    val id: String, val name: String, val email: String, val phone: String?, val country: String,
    val role: String, val emailVerified: Boolean, val google: Boolean, val avatar: String?,
) {
    val isAdmin get() = role == "admin"
    fun toJson(): JsonObject = jsonOf("id" to id, "name" to name, "email" to email, "phone" to phone, "country" to country, "role" to role, "emailVerified" to emailVerified, "google" to google, "avatar" to avatar)
    companion object {
        fun from(o: JsonObject) = User(o.s("id"), o.s("name"), o.s("email"), o.str("phone"), o.s("country"), o.str("role") ?: "user", o.bool("emailVerified"), o.bool("google"), o.str("avatar"))
    }
}

data class Review(val name: String, val rating: Int, val text: String, val createdAt: String, val mine: Boolean) {
    companion object { fun from(o: JsonObject) = Review(o.s("name"), o.int("rating") ?: 0, o.s("text"), o.s("created_at"), o.bool("mine")) }
}

data class Reply(
    val id: String, val message: String, val price: String, val createdAt: String, val isNew: Boolean,
    val businessId: String, val businessName: String, val phone: String?, val whatsapp: String?, val category: String,
    val verified: Boolean, val photo: String?, val rating: Double?, val reviews: Int, val distance: Double?,
) {
    companion object {
        fun from(o: JsonObject): Reply { val b = o.obj("business")
            return Reply(o.s("id"), o.s("message"), o.s("price"), o.s("created_at"), o.bool("new"), b.s("id"), b.s("name"), b.str("phone"), b.str("whatsapp"), b.s("category"), b.bool("verified"), b.str("photo"), b.dbl("rating"), b.int("reviews") ?: 0, b.dbl("distance")) }
    }
}

data class HelpRequest(
    val id: String, val category: String, val title: String, val details: String, val photos: List<String>, val area: String,
    val urgency: String, val status: String, val createdAt: String, val replies: List<Reply> = emptyList(),
    val distance: Double? = null, val businessId: String? = null, val businessName: String? = null, val replied: Boolean = false,
) {
    companion object {
        fun from(o: JsonObject) = HelpRequest(
            o.s("id"), o.s("category"), o.s("title"), o.s("details"), o.arr("photos").strings(), o.s("area"), o.str("urgency") ?: "normal",
            o.str("status") ?: "open", o.s("created_at"), o.arr("replies").objects().map { Reply.from(it) }, o.dbl("distance"),
            o.str("business_id"), o.str("business_name"), o.bool("replied"),
        )
    }
}

data class AiAnswer(
    val categories: List<String>, val problem: String, val reply: String, val tips: List<String>, val urgency: String,
    val openNow: Boolean, val comesToYou: Boolean, val search: String, val photoSkipped: Boolean,
) {
    companion object {
        fun from(o: JsonObject) = AiAnswer(o.arr("categories").strings(), o.s("problem"), o.s("reply"), o.arr("tips").strings(), o.str("urgency") ?: "normal", o.bool("openNow"), o.bool("comesToYou"), o.s("search"), o.bool("photoSkipped"))
    }
}

data class GeoResult(val label: String, val lat: Double, val lng: Double, val city: String, val country: String) {
    companion object { fun from(o: JsonObject) = GeoResult(o.s("label"), o.dbl("lat") ?: 0.0, o.dbl("lng") ?: 0.0, o.s("city"), o.s("country")) }
}
