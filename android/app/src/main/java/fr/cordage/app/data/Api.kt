package fr.cordage.app.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

class SessionExpired : Exception("Session expirée, reconnecte-toi.")
class ApiError(message: String) : Exception(message)

class Session(context: Context) {
    private val prefs = context.getSharedPreferences("cordage", Context.MODE_PRIVATE)
    var server: String
        get() = prefs.getString("server", "") ?: ""
        set(value) = prefs.edit().putString("server", value).apply()
    var cookie: String?
        get() = prefs.getString("cookie", null)
        set(value) = prefs.edit().putString("cookie", value).apply()
    var username: String
        get() = prefs.getString("username", "") ?: ""
        set(value) = prefs.edit().putString("username", value).apply()
    var theme: String
        get() = prefs.getString("theme", "system") ?: "system"
        set(value) = prefs.edit().putString("theme", value).apply()
}

class Api(private val session: Session) {
    val json = Json { ignoreUnknownKeys = true; explicitNulls = false }
    private val client = OkHttpClient.Builder()
        .followRedirects(false)
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()
    private val jsonType = "application/json".toMediaType()

    private suspend fun call(method: String, path: String, body: String? = null): JsonElement = withContext(Dispatchers.IO) {
        val base = session.server.trimEnd('/')
        if (base.isEmpty()) throw ApiError("Adresse du serveur manquante")
        val builder = Request.Builder().url(base + path)
            .method(method, body?.toRequestBody(jsonType) ?: if (method == "GET" || method == "DELETE") null else "{}".toRequestBody(jsonType))
        session.cookie?.let { builder.header("Cookie", it) }
        val response = try {
            client.newCall(builder.build()).execute()
        } catch (e: IOException) {
            throw ApiError("Serveur injoignable. Vérifie la connexion.")
        }
        response.use {
            if (it.code in 300..399 || it.code == 401 && path != "/api/mobile/login") throw SessionExpired()
            if (it.code == 404) throw ApiError("Ce site n'a pas encore l'API mobile : déploie la dernière version.")
            val text = it.body?.string().orEmpty()
            val root = runCatching { json.parseToJsonElement(text) as JsonObject }.getOrNull()
                ?: throw ApiError("Réponse inattendue du serveur (${it.code})")
            if (root["ok"]?.jsonPrimitive?.boolean != true) {
                throw ApiError(root["error"]?.jsonPrimitive?.contentOrNull ?: "Erreur ${it.code}")
            }
            root["data"] ?: JsonObject(emptyMap())
        }
    }

    private suspend inline fun <reified T> get(path: String): T = json.decodeFromJsonElement(call("GET", path))

    suspend fun login(server: String, username: String, password: String) {
        session.server = server.trim().trimEnd('/')
        val body = json.encodeToString(JsonObject.serializer(), JsonObject(mapOf(
            "username" to kotlinx.serialization.json.JsonPrimitive(username),
            "password" to kotlinx.serialization.json.JsonPrimitive(password),
        )))
        val data = json.decodeFromJsonElement<LoginData>(call("POST", "/api/mobile/login", body))
        session.cookie = "${data.cookieName}=${data.token}"
        session.username = data.username
    }

    fun logout() {
        session.cookie = null
    }

    suspend fun overview(): Overview = get("/api/mobile/overview")
    suspend fun customer(id: Int): CustomerDetail = get("/api/mobile/customers/$id")
    suspend fun stock(): List<Reel> = get("/api/mobile/stock")
    suspend fun stats(year: Int): Stats = get("/api/mobile/stats?year=$year")

    suspend fun createJob(job: NewJob) {
        call("POST", "/api/mobile/jobs", json.encodeToString(NewJob.serializer(), job))
    }

    suspend fun setStatus(jobId: Int, field: String, enabled: Boolean) {
        call("PATCH", "/api/mobile/jobs/$jobId", """{"field":"$field","enabled":$enabled}""")
    }

    suspend fun deleteJob(jobId: Int) {
        call("DELETE", "/api/mobile/jobs/$jobId")
    }

    suspend fun setLaborPrice(price: Double) {
        call("PATCH", "/api/mobile/settings", """{"laborPrice":$price}""")
    }
}
