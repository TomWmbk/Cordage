package fr.cordage.app.ui

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import fr.cordage.app.data.Api
import fr.cordage.app.data.CustomerDetail
import fr.cordage.app.data.Job
import fr.cordage.app.data.NewJob
import fr.cordage.app.data.Overview
import fr.cordage.app.data.CustomerInput
import fr.cordage.app.data.Reel
import fr.cordage.app.data.ReelInput
import fr.cordage.app.data.ReferenceInput
import fr.cordage.app.data.Requests
import fr.cordage.app.data.SessionExpired
import fr.cordage.app.data.Session
import fr.cordage.app.data.Stats
import fr.cordage.app.data.StatsFilter
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.launch

data class Message(val text: String, val undo: (() -> Unit)? = null)

class AppViewModel(app: Application) : AndroidViewModel(app) {
    val session = Session(app)
    private val api = Api(session)

    var loggedIn by mutableStateOf(session.cookie != null)
        private set
    var theme by mutableStateOf(session.theme)
        private set
    var overview by mutableStateOf<Overview?>(null)
        internal set
    var stock by mutableStateOf<List<Reel>?>(null)
        internal set
    var stats by mutableStateOf<Stats?>(null)
        internal set
    var statsFilter by mutableStateOf(StatsFilter())
        private set
    var requests by mutableStateOf<Requests?>(null)
        internal set
    var customer by mutableStateOf<CustomerDetail?>(null)
        internal set
    var refreshing by mutableStateOf(false)
        private set
    // Poses dont une action est en cours : leurs boutons attendent.
    var busy by mutableStateOf(setOf<Int>())
        private set

    private val _messages = MutableSharedFlow<Message>(extraBufferCapacity = 4)
    val messages = _messages.asSharedFlow()

    init {
        if (loggedIn) refresh()
    }

    private fun say(text: String, undo: (() -> Unit)? = null) {
        _messages.tryEmit(Message(text, undo))
    }

    private fun run(block: suspend () -> Unit) = viewModelScope.launch {
        try {
            block()
        } catch (e: SessionExpired) {
            api.logout()
            loggedIn = false
            say(e.message ?: "Session expirée")
        } catch (e: Exception) {
            say(e.message ?: "Erreur inattendue")
        }
    }

    fun login(server: String, username: String, password: String, onError: (String) -> Unit) = viewModelScope.launch {
        try {
            api.login(server, username, password)
            loggedIn = true
            refresh()
        } catch (e: Exception) {
            onError(e.message ?: "Connexion impossible")
        }
    }

    fun logout() {
        api.logout()
        overview = null; stock = null; stats = null; customer = null; requests = null
        loggedIn = false
    }

    fun setThemeMode(mode: String) {
        session.theme = mode
        theme = mode
    }

    fun refresh() = run {
        refreshing = true
        try {
            overview = api.overview()
        } finally {
            refreshing = false
        }
    }

    fun loadStock() = run { stock = api.stock() }

    fun loadStats(filter: StatsFilter = statsFilter) = run {
        statsFilter = filter
        val result = api.stats(filter)
        // Une réponse lente ne remplace pas celle du dernier filtre choisi.
        if (filter == statsFilter) stats = result
    }

    fun loadRequests() = run { requests = api.requests() }

    // Action serveur suivie d'un rechargement ; onError garde le formulaire ouvert.
    fun act(done: String?, onDone: () -> Unit = {}, onError: ((String) -> Unit)? = null, reload: suspend () -> Unit = { overview = api.overview() }, block: suspend () -> Unit) = viewModelScope.launch {
        try {
            block()
            reload()
            onDone()
            done?.let { say(it) }
        } catch (e: SessionExpired) {
            api.logout(); loggedIn = false
            say(e.message ?: "Session expirée")
        } catch (e: Exception) {
            val text = e.message ?: "Erreur inattendue"
            if (onError != null) onError(text) else say(text)
        }
    }

    private suspend fun reloadCustomer(id: Int) {
        overview = api.overview()
        if (customer?.id == id) customer = api.customer(id)
    }

    fun updateJob(id: Int, job: NewJob, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Pose modifiée", onDone, onError) { api.updateJob(id, job) }

    fun setReceived(job: Job, received: String, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Paiement enregistré", onDone, onError) { api.setReceived(job.id, received) }

    fun updateCustomer(id: Int, input: CustomerInput, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Client modifié", onDone, onError, reload = { reloadCustomer(id) }) { api.updateCustomer(id, input) }

    fun deleteCustomer(id: Int, onDone: () -> Unit) = act("Client supprimé", onDone) { api.deleteCustomer(id) }

    fun inviteCustomer(id: Int, reference: String, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Invitation envoyée", onDone, onError, reload = { reloadCustomer(id) }) { api.inviteCustomer(id, reference) }

    fun unlinkCustomer(id: Int) = act("Compte délié", reload = { reloadCustomer(id) }) { api.unlinkCustomer(id) }

    private suspend fun reloadRequests() { requests = api.requests(); overview = api.overview() }

    fun answerStringing(id: Int, accept: Boolean) =
        act(if (accept) "Ajoutée au plan de travail" else "Demande refusée", reload = { reloadRequests() }) { api.answerStringing(id, accept) }

    fun answerLink(id: Int, accept: Boolean, customerId: Int?, sport: String?) =
        act(if (accept) "Compte lié" else "Demande refusée", reload = { reloadRequests() }) { api.answerLink(id, accept, customerId, sport) }

    fun cancelInvite(id: Int) = act("Invitation annulée", reload = { reloadRequests() }) { api.cancelInvite(id) }

    private suspend fun reloadStock() { stock = api.stock(); overview = api.overview() }

    fun saveReference(id: Int?, input: ReferenceInput, onDone: () -> Unit, onError: (String) -> Unit) =
        act(if (id == null) "Référence ajoutée" else "Référence modifiée", onDone, onError, reload = { reloadStock() }) {
            if (id == null) api.createReference(input) else api.updateReference(id, input)
        }

    fun deleteReference(id: Int, onDone: () -> Unit) = act("Référence supprimée", onDone, reload = { reloadStock() }) { api.deleteReference(id) }

    fun addReel(referenceId: Int, input: ReelInput, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Bobine ajoutée", onDone, onError, reload = { reloadStock() }) { api.addReel(referenceId, input) }

    fun updateReel(referenceId: Int, reelId: Int, input: ReelInput, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Bobine corrigée", onDone, onError, reload = { reloadStock() }) { api.updateReel(referenceId, reelId, input) }

    fun cancelReel(referenceId: Int, reelId: Int) = act("Bobine retirée", reload = { reloadStock() }) { api.cancelReel(referenceId, reelId) }

    fun updateProfile(username: String, email: String, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Profil enregistré", onDone, onError) { api.updateProfile(username, email) }

    fun changePassword(current: String, next: String, confirm: String, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Mot de passe modifié", onDone, onError, reload = {}) { api.changePassword(current, next, confirm) }

    fun addBrand(name: String, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Marque ajoutée", onDone, onError) { api.addBrand(name) }

    fun exportCsv(onReady: (String) -> Unit) = act(null, reload = {}) { onReady(api.exportCsv()) }

    fun openCustomer(id: Int) = run {
        customer = null
        customer = api.customer(id)
    }

    private suspend fun reloadAll() {
        overview = api.overview()
        customer?.let { customer = api.customer(it.id) }
    }

    // Coche des étapes sur une ou plusieurs poses, dans l'ordre. L'annulation remet chaque pose comme avant.
    fun advance(jobs: List<Job>, fields: List<String>, done: String) = run {
        val ids = jobs.map { it.id }.toSet()
        if (ids.any { it in busy }) return@run
        busy = busy + ids
        val changed = mutableListOf<Pair<Job, String>>()
        try {
            for (job in jobs) for (field in fields) {
                api.setStatus(job.id, field, true)
                changed += job to field
            }
        } catch (e: SessionExpired) {
            throw e
        } catch (e: Exception) {
            throw if (changed.isEmpty()) e else Exception("${changed.map { it.first.id }.distinct().size} sur ${jobs.size} enregistrées. ${e.message}")
        } finally {
            busy = busy - ids
            runCatching { reloadAll() }
        }
        say(done) {
            run {
                changed.reversed().forEach { (job, field) ->
                    // Un acompte déjà reçu ne doit pas disparaître avec l'annulation.
                    if (field == "isPaid" && job.receivedCents > 0) api.setReceived(job.id, "${job.receivedCents / 100}.${"%02d".format(job.receivedCents % 100)}")
                    else api.setStatus(job.id, field, false)
                }
                reloadAll()
            }
        }
    }

    // Décoche une étape touchée par erreur.
    fun undoStep(job: Job, field: String) = run {
        api.setStatus(job.id, field, false)
        reloadAll()
    }

    fun delete(job: Job) = run {
        api.deleteJob(job.id)
        overview = api.overview()
        say("Pose supprimée")
    }

    fun createJob(job: NewJob, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Pose ajoutée pour ${job.firstName}", onDone, onError) { api.createJob(job) }

    fun setLengths(metres: Map<String, String>, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Longueurs enregistrées", onDone, onError) { api.setLengths(metres) }

    fun setReadyMessage(text: String, onDone: () -> Unit, onError: (String) -> Unit) =
        act("Message enregistré", onDone, onError) { api.setReadyMessage(text) }

    fun setLaborPrice(price: Double) = act("Prix de la pose : ${euro(price)}") { api.setLaborPrice(price) }
}
