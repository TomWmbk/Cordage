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
import fr.cordage.app.data.Reel
import fr.cordage.app.data.SessionExpired
import fr.cordage.app.data.Session
import fr.cordage.app.data.Stats
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.launch
import java.time.LocalDate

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
    var statsYear by mutableStateOf(LocalDate.now().year)
        private set
    var customer by mutableStateOf<CustomerDetail?>(null)
        internal set
    var refreshing by mutableStateOf(false)
        private set
    var closing by mutableStateOf(setOf<Int>())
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
        overview = null; stock = null; stats = null; customer = null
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

    fun loadStats(year: Int = statsYear) = run {
        statsYear = year
        stats = api.stats(year)
    }

    fun openCustomer(id: Int) = run {
        customer = null
        customer = api.customer(id)
    }

    private fun patchLocal(id: Int, change: (Job) -> Job) {
        overview = overview?.let { o -> o.copy(jobs = o.jobs.map { if (it.id == id) change(it) else it }) }
    }

    fun toggle(job: Job, field: String) {
        val enabled = when (field) {
            "isDone" -> !job.isDone
            "isPaid" -> !job.isPaid
            else -> !job.isReturned
        }
        val updated = when (field) {
            "isDone" -> job.copy(isDone = enabled, isReturned = if (enabled) job.isReturned else false)
            "isPaid" -> job.copy(isPaid = enabled)
            else -> job.copy(isReturned = enabled)
        }
        patchLocal(job.id) { updated }
        val finished = updated.isDone && updated.isPaid && updated.isReturned
        run {
            try {
                api.setStatus(job.id, field, enabled)
            } catch (e: Exception) {
                patchLocal(job.id) { job }
                throw e
            }
            if (finished) {
                closing = closing + job.id
                kotlinx.coroutines.delay(900)
                overview = api.overview()
                closing = closing - job.id
                say("${job.customerName.substringBefore(' ')} clôturée") {
                    run {
                        api.setStatus(job.id, field, false)
                        overview = api.overview()
                    }
                }
            }
        }
    }

    fun delete(job: Job) = run {
        api.deleteJob(job.id)
        overview = api.overview()
        say("Pose supprimée")
    }

    fun createJob(job: NewJob, onDone: () -> Unit, onError: (String) -> Unit) = viewModelScope.launch {
        try {
            api.createJob(job)
            overview = api.overview()
            onDone()
            say("Pose ajoutée pour ${job.firstName}")
        } catch (e: SessionExpired) {
            api.logout(); loggedIn = false
        } catch (e: Exception) {
            onError(e.message ?: "Erreur")
        }
    }

    fun setLaborPrice(price: Double) = run {
        api.setLaborPrice(price)
        overview = api.overview()
    }
}
