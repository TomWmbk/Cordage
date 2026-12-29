package fr.cordage.app.ui

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.People
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.SportsTennis
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import fr.cordage.app.data.Customer
import fr.cordage.app.data.Job

private enum class Tab(val label: String, val icon: ImageVector) {
    Plan("Plan", Icons.Outlined.SportsTennis),
    Clients("Clients", Icons.Outlined.People),
    Stock("Stock", Icons.Outlined.Inventory2),
    Stats("Stats", Icons.Outlined.BarChart),
    Reglages("Réglages", Icons.Outlined.Settings),
}

private fun whatsAppNumber(phone: String): String {
    val digits = phone.filter { it.isDigit() }
    return if (digits.startsWith("0") && digits.length == 10) "33" + digits.drop(1) else digits
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CordageApp(vm: AppViewModel) {
    val p = LocalPalette.current
    val context = LocalContext.current
    var tab by rememberSaveable { mutableStateOf(Tab.Plan) }
    var client by remember { mutableStateOf<Customer?>(null) }
    var openJob by remember { mutableStateOf<Job?>(null) }
    var editJob by remember { mutableStateOf<Job?>(null) }
    var requestsOpen by remember { mutableStateOf(false) }
    var newJob by remember { mutableStateOf(false) }
    var prefill by remember { mutableStateOf<Customer?>(null) }
    val snackbar = remember { SnackbarHostState() }

    LaunchedEffect(Unit) {
        vm.messages.collect { m ->
            val result = snackbar.showSnackbar(m.text, actionLabel = m.undo?.let { "Annuler" }, duration = SnackbarDuration.Short)
            if (result == SnackbarResult.ActionPerformed) m.undo?.invoke()
        }
    }

    BackHandler(enabled = client != null || requestsOpen || tab != Tab.Plan) {
        when {
            client != null -> client = null
            requestsOpen -> requestsOpen = false
            else -> tab = Tab.Plan
        }
    }

    fun open(uri: String) { runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(uri))) } }
    val whatsApp = { phone: String -> open("https://wa.me/${whatsAppNumber(phone)}") }
    val whatsAppText = { phone: String, text: String -> open("https://wa.me/${whatsAppNumber(phone)}?text=${Uri.encode(text)}") }
    val export = {
        vm.exportCsv { csv ->
            val file = java.io.File(context.cacheDir, "cordage.csv").apply { writeText(csv) }
            val uri = androidx.core.content.FileProvider.getUriForFile(context, "${context.packageName}.files", file)
            val send = Intent(Intent.ACTION_SEND).setType("text/csv").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            runCatching { context.startActivity(Intent.createChooser(send, "Exporter les poses")) }
        }
        Unit
    }
    val call = { phone: String -> runCatching { context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone"))) }; Unit }
    val customerOf = { id: Int -> vm.overview?.customers?.firstOrNull { it.id == id } }

    Scaffold(
        containerColor = p.bg,
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            if (tab == Tab.Plan && client == null && !requestsOpen && vm.overview != null) {
                ExtendedFloatingActionButton(
                    onClick = { prefill = null; newJob = true },
                    containerColor = p.ink, contentColor = p.bg,
                    icon = { Icon(Icons.Outlined.Add, null) },
                    text = { Text("Nouvelle pose", style = Type.body.copy(fontWeight = FontWeight.ExtraBold)) },
                )
            }
        },
        bottomBar = {
            NavigationBar(containerColor = p.surface) {
                Tab.entries.forEach { t ->
                    NavigationBarItem(
                        selected = tab == t && client == null && !requestsOpen,
                        onClick = { tab = t; client = null; requestsOpen = false },
                        icon = { Icon(t.icon, null) },
                        label = { Text(t.label, style = Type.label) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = p.bg, indicatorColor = p.ink, selectedTextColor = p.ink,
                            unselectedIconColor = p.muted, unselectedTextColor = p.muted,
                        ),
                    )
                }
            }
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            val c = client
            when {
                requestsOpen -> RequestsScreen(vm) { requestsOpen = false }
                c != null -> ClientDetailScreen(vm, c, onBack = { client = null }, onNewJob = { prefill = it; newJob = true }, onWhatsApp = whatsApp, onCall = call)
                tab == Tab.Plan -> PlanScreen(vm, onOpenJob = { openJob = it }, onOpenRequests = { requestsOpen = true })
                tab == Tab.Clients -> ClientsScreen(vm) { client = it }
                tab == Tab.Stock -> StockScreen(vm)
                tab == Tab.Stats -> StatsScreen(vm) { id -> customerOf(id)?.let { client = it } }
                else -> SettingsScreen(vm, export)
            }
        }
    }

    openJob?.let { selected ->
        val job = vm.overview?.jobs?.firstOrNull { it.id == selected.id } ?: selected
        ModalBottomSheet(onDismissRequest = { openJob = null }, containerColor = p.surface, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
            JobDetail(
                job,
                onToggle = { vm.toggle(job, it.field) },
                onCustomer = { customerOf(job.customerId)?.let { client = it }; openJob = null },
                onWhatsApp = job.phone?.let { phone -> { text: String -> whatsAppText(phone, text) } },
                onEdit = { editJob = job; openJob = null },
                onReceived = { received, onError -> vm.setReceived(job, received, onDone = {}, onError = onError) },
                onDelete = { vm.delete(job); openJob = null },
            )
        }
    }

    if (newJob) {
        val o = vm.overview
        if (o != null) {
            ModalBottomSheet(onDismissRequest = { newJob = false }, containerColor = p.surface, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
                NewJobForm(o, prefill) { job, onError ->
                    vm.createJob(job, onDone = { newJob = false; client = null; tab = Tab.Plan }, onError = onError)
                }
            }
        }
    }

    editJob?.let { job ->
        val o = vm.overview
        if (o != null) {
            ModalBottomSheet(onDismissRequest = { editJob = null }, containerColor = p.surface, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
                NewJobForm(o, null, job) { input, onError ->
                    vm.updateJob(job.id, input, onDone = { editJob = null }, onError = onError)
                }
            }
        }
    }
}
