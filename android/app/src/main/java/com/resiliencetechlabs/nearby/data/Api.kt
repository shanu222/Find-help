package com.resiliencetechlabs.nearby.data

import com.resiliencetechlabs.nearby.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** An error from the server (or the network) with a message that can be shown to people as it is. */
class ApiException(message: String, val status: Int = 0, val code: String? = null) : Exception(message)

val json = Json { ignoreUnknownKeys = true; isLenient = true; explicitNulls = false }

// ---- small helpers to read loosely-typed JSON safely ----
fun JsonObject?.str(k: String): String? = (this?.get(k) as? JsonPrimitive)?.takeIf { it !is JsonNull }?.content
fun JsonObject?.s(k: String): String = str(k) ?: ""
fun JsonObject?.dbl(k: String): Double? = (this?.get(k) as? JsonPrimitive)?.doubleOrNull
fun JsonObject?.int(k: String): Int? = (this?.get(k) as? JsonPrimitive)?.intOrNull ?: dbl(k)?.toInt()
fun JsonObject?.bool(k: String): Boolean = (this?.get(k) as? JsonPrimitive)?.booleanOrNull ?: false
fun JsonObject?.obj(k: String): JsonObject? = this?.get(k) as? JsonObject
fun JsonObject?.arr(k: String): JsonArray = (this?.get(k) as? JsonArray) ?: JsonArray(emptyList())
fun JsonArray.objects(): List<JsonObject> = mapNotNull { it as? JsonObject }
fun JsonArray.strings(): List<String> = mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p !is JsonNull }?.content }
fun enc(s: String): String = URLEncoder.encode(s, "UTF-8")

/** Builds a JSON object from Kotlin values (strings, numbers, booleans, lists, maps, JsonElements). */
fun jsonOf(vararg pairs: Pair<String, Any?>): JsonObject = JsonObject(pairs.associate { (k, v) -> k to toJson(v) })
fun toJson(v: Any?): JsonElement = when (v) {
    null -> JsonNull
    is JsonElement -> v
    is String -> JsonPrimitive(v)
    is Number -> JsonPrimitive(v)
    is Boolean -> JsonPrimitive(v)
    is Map<*, *> -> JsonObject(v.entries.associate { (k, x) -> k.toString() to toJson(x) })
    is Iterable<*> -> JsonArray(v.map { toJson(it) })
    else -> JsonPrimitive(v.toString())
}

object Api {
    val base: String = BuildConfig.API_URL.trimEnd('/')
    var token: String? = null
    var onSignedOut: (() -> Unit)? = null

    val http: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()
    /** For calls that wait on outside map services (they can take up to a minute when busy). */
    private val slowHttp: OkHttpClient by lazy { http.newBuilder().readTimeout(80, TimeUnit.SECONDS).callTimeout(90, TimeUnit.SECONDS).build() }

    fun photoUrl(u: String?): String? = when {
        u.isNullOrBlank() -> null
        u.startsWith("/") -> base + u
        else -> u
    }

    suspend fun get(path: String, slow: Boolean = false): JsonObject = call("GET", path, null, slow)
    suspend fun post(path: String, body: JsonObject = JsonObject(emptyMap())): JsonObject = call("POST", path, body)
    suspend fun patch(path: String, body: JsonObject): JsonObject = call("PATCH", path, body)
    suspend fun delete(path: String): JsonObject = call("DELETE", path, null)

    /** Uploads a JPEG photo; returns its URL. */
    suspend fun upload(bytes: ByteArray): String {
        val req = Request.Builder().url("$base/api/uploads").post(bytes.toRequestBody("image/jpeg".toMediaType())).auth().build()
        return handle(req, "/api/uploads").s("url")
    }

    private fun Request.Builder.auth(): Request.Builder = apply {
        header("Accept", "application/json")
        header("X-Client", "nearby-android/" + BuildConfig.VERSION_NAME)
        token?.let { header("Authorization", "Bearer $it") }
    }

    private suspend fun call(method: String, path: String, body: JsonObject?, slow: Boolean = false): JsonObject {
        val rb = body?.toString()?.toRequestBody("application/json; charset=utf-8".toMediaType())
        val req = Request.Builder().url(base + path).method(method, rb ?: if (method == "POST") "{}".toRequestBody("application/json".toMediaType()) else null).auth().build()
        return handle(req, path, if (slow) slowHttp else http)
    }

    private suspend fun handle(req: Request, path: String, client: OkHttpClient = http): JsonObject = withContext(Dispatchers.IO) {
        val res = try { client.newCall(req).await() } catch (e: SocketTimeoutException) {
            throw ApiException("The server is taking too long to answer. Please try again.", 0, "timeout")
        } catch (e: IOException) {
            throw ApiException("No internet connection. Check your connection and try again.", 0, "offline")
        }
        res.use { r ->
            val text = r.body?.string().orEmpty()
            val j = runCatching { json.parseToJsonElement(text).jsonObject }.getOrDefault(JsonObject(emptyMap()))
            if (r.code == 401 && token != null && !path.startsWith("/api/auth/")) { token = null; onSignedOut?.invoke() }
            if (!r.isSuccessful) throw ApiException(j.str("message") ?: "Something went wrong. Please try again.", r.code, j.str("error"))
            j
        }
    }
}

private suspend fun Call.await(): Response = suspendCancellableCoroutine { cont ->
    enqueue(object : Callback {
        override fun onResponse(call: Call, response: Response) { cont.resume(response) }
        override fun onFailure(call: Call, e: IOException) { if (!cont.isCancelled) cont.resumeWithException(e) }
    })
    cont.invokeOnCancellation { runCatching { cancel() } }
}

