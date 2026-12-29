package fr.cordage.app.ui

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.People
import androidx.compose.material.icons.outlined.SportsTennis
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Text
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
import fr.cordage.app.data.Customer
import fr.cordage.app.data.Job

private enum class Tab(val label: String, val icon: ImageVector) {
    Plan("Plan", Icons.Outlined.SportsTennis),
    Clients("Clients", Icons.Outlined.People),
    Stock("Stock", Icons.Outlined.Inventory2),
    Stats("Stats", Icons.Outlined.BarChart),
}

private fun whatsAppNumber(phone: String): String {
    val digits = phone.filter { it.isDigit() }
    return if (digits.startsWith("0") && digits.length == 10) "33" + digits.drop(1) else digits
}

@Composable
fun CordageApp(vm: AppViewModel) {
    val p = LocalPalette.current
    val context = LocalContext.current
    var tab by rememberSaveable { mutableStateOf(Tab.Plan) }
    var client by remember { mutableStateOf<Customer?>(null) }
    var openJob by remember { mutableStateOf<Job?>(null) }
    var editJob by remember { mutableStateOf<Job?>(null) }
    var requestsOpen by remember { mutableStateOf(false) }
    var settingsOpen by rememberSaveable { mutableStateOf(false) }
    var newJob by remember { mutableStateOf(false) }
    var prefill by remember { mutableStateOf<Customer?>(null) }
    val snackbar = remember { SnackbarHostState() }

    LaunchedEffect(Unit) {
        vm.messages.collect { m ->
            val result = snackbar.showSnackbar(m.text, actionLabel = m.undo?.let { "Annuler" }, duration = SnackbarDuration.Short)
            if (result == SnackbarResult.ActionPerformed) m.undo?.invoke()
        }
    }

    // Du plus au-dessus au plus en dessous : la touche retour ferme un écran à la fois.
    val close: (() -> Unit)? = when {
        editJob != null -> { { editJob = null } }
        newJob -> { { newJob = false } }
        openJob != null -> { { openJob = null } }
        client != null -> { { client = null } }
        requestsOpen -> { { requestsOpen = false } }
        settingsOpen -> { { settingsOpen = false } }
        tab != Tab.Plan -> { { tab = Tab.Plan } }
        else -> null
    }
    BackHandler(enabled = close != null) { close?.invoke() }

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

    val o = vm.overview
    val job = openJob?.let { selected -> o?.jobs?.firstOrNull { it.id == selected.id } }
    // Une pose terminée quitte le plan : sa fiche se ferme avec elle.
    LaunchedEffect(openJob, o) { if (openJob != null && o != null && job == null) openJob = null }
    val overlay = editJob != null || newJob || job != null

    Scaffold(
        containerColor = p.bg,
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = {
            if (!overlay) BottomBar(tab.takeIf { client == null && !requestsOpen && !settingsOpen }, enabled = o != null, onAdd = { prefill = null; newJob = true }) {
                tab = it; client = null; requestsOpen = false; settingsOpen = false
            }
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            val c = client
            val edited = editJob
            when {
                edited != null && o != null -> NewJobForm(o, null, edited, onClose = { editJob = null }) { input, onError -> vm.updateJob(edited.id, input, onDone = { editJob = null }, onError = onError) }
                newJob && o != null -> NewJobForm(o, prefill, onClose = { newJob = false }) { input, onError ->
                    vm.createJob(input, onDone = { newJob = false; client = null; requestsOpen = false; settingsOpen = false; tab = Tab.Plan }, onError = onError)
                }
                job != null -> JobScreen(
                    o, job, busy = job.id in vm.busy,
                    onBack = { openJob = null },
                    onAdvance = { fields, done -> vm.advance(listOf(job), fields, done) },
                    onUndo = { vm.undoStep(job, it) },
                    onCustomer = { customerOf(job.customerId)?.let { client = it }; openJob = null },
                    onWhatsApp = job.phone?.let { phone -> { text: String -> whatsAppText(phone, text) } },
                    onEdit = { editJob = job },
                    onReceived = { received, onDone, onError -> vm.setReceived(job, received, onDone, onError) },
                    onDelete = { vm.delete(job); openJob = null },
                )
                c != null -> ClientDetailScreen(vm, c, onBack = { client = null }, onNewJob = { prefill = it; newJob = true }, onWhatsApp = whatsApp, onCall = call)
                requestsOpen -> RequestsScreen(vm) { requestsOpen = false }
                settingsOpen -> SettingsScreen(vm, onBack = { settingsOpen = false }, onExport = export)
                tab == Tab.Plan -> PlanScreen(vm, onOpenJob = { openJob = it }, onOpenRequests = { requestsOpen = true }, onOpenSettings = { settingsOpen = true })
                tab == Tab.Clients -> ClientsScreen(vm) { client = it }
                tab == Tab.Stock -> StockScreen(vm)
                else -> StatsScreen(vm) { id -> customerOf(id)?.let { client = it } }
            }
        }
    }
}

@Composable
private fun BottomBar(selected: Tab?, enabled: Boolean, onAdd: () -> Unit, onSelect: (Tab) -> Unit) {
    val p = LocalPalette.current
    Column(Modifier.background(p.surface)) {
        HorizontalDivider(color = p.line)
        Row(Modifier.fillMaxWidth().navigationBarsPadding().height(72.dp).padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Tab.entries.forEachIndexed { index, t ->
                if (index == 2) Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
                    Box(Modifier.size(56.dp).clip(CircleShape).background(p.ink).clickable(enabled = enabled, role = Role.Button, onClick = onAdd), contentAlignment = Alignment.Center) {
                        Icon(Icons.Outlined.Add, "Nouvelle pose", tint = p.bg, modifier = Modifier.size(28.dp))
                    }
                }
                val on = t == selected
                Column(
                    Modifier.weight(1f).fillMaxHeight().selectable(on, role = Role.Tab) { onSelect(t) }
                        .drawBehind { if (on) drawRect(p.fait, size = Size(size.width, 3.dp.toPx())) },
                    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterVertically),
                ) {
                    Icon(t.icon, null, tint = if (on) p.ink else p.muted)
                    Text(t.label, style = Type.label, color = if (on) p.ink else p.muted)
                }
            }
        }
    }
}
