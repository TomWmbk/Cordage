package fr.cordage.app.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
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

class SessionExpired : Exception("Session expirée, reconnectez-vous.")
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
            throw ApiError("Serveur injoignable. Vérifiez la connexion.")
        }
        response.use {
            if (it.code in 300..399 || it.code == 401 && path != "/api/mobile/login") throw SessionExpired()
            if (it.code == 404) throw ApiError("Ce site n'a pas encore l'API mobile : déployez la dernière version.")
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
            "username" to JsonPrimitive(username),
            "password" to JsonPrimitive(password),
        )))
        val data = json.decodeFromJsonElement<LoginData>(call("POST", "/api/mobile/login", body))
        session.cookie = "${data.cookieName}=${data.token}"
        session.username = data.username
    }

    fun logout() {
        session.cookie = null
    }

    private fun obj(vararg pairs: Pair<String, Any?>): String = json.encodeToString(JsonObject.serializer(), JsonObject(pairs.filter { it.second != null }.associate { (k, v) ->
        k to when (v) {
            is Boolean -> JsonPrimitive(v)
            is Number -> JsonPrimitive(v)
            else -> JsonPrimitive(v.toString())
        }
    }))

    suspend fun overview(): Overview = get("/api/mobile/overview")
    suspend fun customer(id: Int): CustomerDetail = get("/api/mobile/customers/$id")
    suspend fun stock(): List<Reel> = get("/api/mobile/stock")
    suspend fun requests(): Requests = get("/api/mobile/requests")

    suspend fun stats(filter: StatsFilter): Stats {
        val query = listOfNotNull(
            "period=${filter.period}",
            filter.sport?.let { "sport=$it" },
            filter.string?.let { "string=$it" },
            filter.state?.let { "state=$it" },
        ).joinToString("&")
        return get("/api/mobile/stats?$query")
    }

    suspend fun createJob(job: NewJob) {
        call("POST", "/api/mobile/jobs", json.encodeToString(NewJob.serializer(), job))
    }

    suspend fun updateJob(id: Int, job: NewJob) {
        call("PUT", "/api/mobile/jobs/$id", json.encodeToString(NewJob.serializer(), job))
    }

    suspend fun setStatus(jobId: Int, field: String, enabled: Boolean) {
        call("PATCH", "/api/mobile/jobs/$jobId", obj("field" to field, "enabled" to enabled))
    }

    suspend fun setReceived(jobId: Int, received: String) {
        call("PATCH", "/api/mobile/jobs/$jobId", obj("received" to received))
    }

    suspend fun deleteJob(jobId: Int) {
        call("DELETE", "/api/mobile/jobs/$jobId")
    }

    suspend fun updateCustomer(id: Int, input: CustomerInput) {
        call("PUT", "/api/mobile/customers/$id", json.encodeToString(CustomerInput.serializer(), input))
    }

    suspend fun deleteCustomer(id: Int) {
        call("DELETE", "/api/mobile/customers/$id")
    }

    suspend fun inviteCustomer(id: Int, reference: String) {
        call("POST", "/api/mobile/customers/$id/invite", obj("reference" to reference))
    }

    suspend fun unlinkCustomer(id: Int) {
        call("DELETE", "/api/mobile/customers/$id/invite")
    }

    suspend fun answerStringing(id: Int, accept: Boolean) {
        call("POST", "/api/mobile/requests/stringing/$id", obj("accept" to accept))
    }

    suspend fun answerLink(id: Int, accept: Boolean, customerId: Int?, sport: String?) {
        call("POST", "/api/mobile/requests/link/$id", obj("accept" to accept, "customerId" to (customerId?.toString() ?: "new"), "sport" to sport))
    }

    suspend fun cancelInvite(id: Int) {
        call("DELETE", "/api/mobile/requests/invites/$id")
    }

    suspend fun createReference(input: ReferenceInput) {
        call("POST", "/api/mobile/stock", json.encodeToString(ReferenceInput.serializer(), input))
    }

    suspend fun updateReference(id: Int, input: ReferenceInput) {
        call("PUT", "/api/mobile/stock/$id", json.encodeToString(ReferenceInput.serializer(), input))
    }

    suspend fun deleteReference(id: Int) {
        call("DELETE", "/api/mobile/stock/$id")
    }

    suspend fun addReel(referenceId: Int, input: ReelInput) {
        call("POST", "/api/mobile/stock/$referenceId", json.encodeToString(ReelInput.serializer(), input))
    }

    suspend fun updateReel(referenceId: Int, reelId: Int, input: ReelInput) {
        call("PUT", "/api/mobile/stock/$referenceId/reels/$reelId", json.encodeToString(ReelInput.serializer(), input))
    }

    suspend fun cancelReel(referenceId: Int, reelId: Int) {
        call("DELETE", "/api/mobile/stock/$referenceId/reels/$reelId")
    }

    suspend fun setLaborPrice(price: Double) {
        call("PATCH", "/api/mobile/settings", obj("laborPrice" to price))
    }

    suspend fun setReadyMessage(text: String) {
        call("PATCH", "/api/mobile/settings", obj("readyMessage" to text))
    }

    // Clés : Tennis_full, Tennis_mains, Tennis_crosses… en mètres.
    suspend fun setLengths(metres: Map<String, String>) {
        call("PUT", "/api/mobile/settings", obj(*metres.toList().toTypedArray()))
    }

    // Clés : lowStockPoses, puis threshold_<id> (vide : seuil général) et email_<id> par cordage.
    suspend fun setStockAlerts(values: Map<String, Any>) {
        call("PATCH", "/api/mobile/settings", obj(*values.toList().toTypedArray()))
    }

    suspend fun updateProfile(username: String, email: String?) {
        call("PATCH", "/api/mobile/profile", obj("username" to username, "email" to email))
        session.username = username
    }

    suspend fun changePassword(current: String, next: String, confirm: String) {
        // Le serveur refuse tous les anciens jetons, dont celui-ci : on garde le nouveau.
        val data = call("POST", "/api/mobile/password", obj("currentPassword" to current, "newPassword" to next, "confirmPassword" to confirm)) as? JsonObject
        val name = data?.get("cookieName")?.jsonPrimitive?.contentOrNull
        val token = data?.get("token")?.jsonPrimitive?.contentOrNull
        if (name != null && token != null) session.cookie = "$name=$token"
    }

    suspend fun addBrand(name: String) {
        call("POST", "/api/mobile/brands", obj("name" to name))
    }

    suspend fun exportCsv(): String = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(session.server.trimEnd('/') + "/api/mobile/export")
        session.cookie?.let { request.header("Cookie", it) }
        val response = try { client.newCall(request.build()).execute() } catch (e: IOException) { throw ApiError("Serveur injoignable. Vérifiez la connexion.") }
        response.use {
            if (it.code in 300..399 || it.code == 401) throw SessionExpired()
            if (!it.isSuccessful) throw ApiError("Export impossible (${it.code})")
            it.body?.string().orEmpty()
        }
    }
}
