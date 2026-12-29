package fr.cordage.app.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Inbox
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.cordage.app.data.Job
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlanScreen(vm: AppViewModel, onOpenJob: (Job) -> Unit, onOpenRequests: () -> Unit) {
    val p = LocalPalette.current
    val o = vm.overview
    val jobs = o?.jobs.orEmpty()
    val returnedUnpaid = jobs.filter { it.isReturned && !it.isPaid }
    val debt = returnedUnpaid.sumOf { it.dueCents }
    var filter by remember { mutableStateOf<String?>(null) }
    fun choose(key: String) { filter = if (filter == key) null else key }
    val visible = when (filter) {
        "todo" -> jobs.filter { !it.isDone }
        "ready" -> jobs.filter { it.isDone && !it.isReturned }
        "unpaid" -> returnedUnpaid
        else -> jobs
    }
    val date = LocalDate.now().format(DateTimeFormatter.ofPattern("EEEE d MMMM", Locale.FRENCH)).replaceFirstChar { it.uppercase() }

    PullToRefreshBox(isRefreshing = vm.refreshing, onRefresh = { vm.refresh() }, modifier = Modifier.fillMaxSize()) {
        LazyColumn(contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 96.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                ScreenHeader(date, "Plan de travail") {
                    IconButton(onClick = onOpenRequests) {
                        BadgedBox(badge = { if ((o?.pendingRequests ?: 0) > 0) Badge(containerColor = p.paye) { Text("${o?.pendingRequests}") } }) {
                            Icon(Icons.Outlined.Inbox, "Demandes de cordage", tint = p.ink)
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(bottom = 4.dp)) {
                    Tile("${jobs.count { !it.isDone }}", "À corder", selected = filter == "todo") { choose("todo") }
                    Tile("${jobs.count { it.isDone && !it.isReturned }}", "À rendre", selected = filter == "ready") { choose("ready") }
                    Tile(euroCents(-debt), "Solde · ${returnedUnpaid.size} rendue${if (returnedUnpaid.size > 1) "s" else ""}", color = if (debt > 0) p.paye else null, selected = filter == "unpaid") { choose("unpaid") }
                }
            }
            if (o == null) {
                item { Text("Chargement…", style = Type.body, color = p.muted, modifier = Modifier.padding(20.dp)) }
            } else if (jobs.isEmpty()) {
                item {
                    Box(Modifier.fillMaxWidth().border(1.dp, p.line).padding(28.dp), contentAlignment = Alignment.Center) {
                        Text("Plus rien sur l'établi.", style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.muted)
                    }
                }
            }
            if (jobs.isNotEmpty() && visible.isEmpty()) {
                item { Text("Aucune raquette dans cet état. Touchez à nouveau la case pour tout revoir.", style = Type.body, color = p.muted, modifier = Modifier.padding(vertical = 12.dp)) }
            }
            items(visible, key = { it.id }) { job ->
                JobCard(job, closing = job.id in vm.closing, onToggle = { vm.toggle(job, it.field) }, onOpen = { onOpenJob(job) }, modifier = Modifier.animateItem())
            }
            item {
                Text("Les trois pastilles allumées clôturent la pose. Tirez vers le bas pour actualiser.", style = Type.small, color = p.muted, modifier = Modifier.padding(top = 4.dp))
            }
        }
    }
}

@Composable
fun JobCard(job: Job, closing: Boolean, onToggle: (Step) -> Unit, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    val p = LocalPalette.current
    val (state, color) = stateOf(job)
    val alpha by animateFloatAsState(if (closing) 0f else 1f, tween(500, delayMillis = 400), label = "close")
    Row(
        modifier.fillMaxWidth().alpha(alpha).background(p.surface).border(1.dp, p.line).padding(start = 12.dp, end = 10.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Pastille(job, pulse = closing)
        Column(Modifier.weight(1f).clickable(onClick = onOpen)) {
            Text(job.customerName.uppercase(), style = Type.name, color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text("${job.sport} · ${job.tension} kg${if (job.hybrid) " · hybride" else ""}", style = Type.small, color = p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(state, style = Type.label, color = color, maxLines = 2)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Step.entries.forEach { step ->
                StepButton(step, job.has(step), enabled = step != Step.Rendu || job.isDone) { onToggle(step) }
            }
        }
    }
}

@Composable
fun JobDetail(
    job: Job,
    onToggle: (Step) -> Unit,
    onCustomer: () -> Unit,
    onWhatsApp: ((String) -> Unit)?,
    onEdit: () -> Unit,
    onReceived: (String, (String) -> Unit) -> Unit,
    onDelete: () -> Unit,
) {
    val p = LocalPalette.current
    val (state, color) = stateOf(job)
    var payment by remember { mutableStateOf(false) }
    var received by remember(job.id, job.receivedCents) { mutableStateOf(if (job.receivedCents > 0) fmtMoney(job.receivedCents) else "") }
    var error by remember { mutableStateOf<String?>(null) }
    var confirmDelete by remember { mutableStateOf(false) }

    Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 24.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Pastille(job, size = 54.dp)
            Column {
                Text(job.customerName.uppercase(), style = Type.title.copy(fontSize = 28.sp), color = p.ink)
                Text(listOf(job.sport, job.racket).filter { it.isNotBlank() }.joinToString(" · "), style = Type.small, color = p.muted)
                Text(state, style = Type.label, color = color)
            }
        }
        Spacer(Modifier.height(12.dp))
        Panel {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                DetailLine(if (job.hybrid) "Tension (montants / travers)" else "Tension", "${job.tension} kg")
                if (job.hybrid) {
                    val (mains, crosses) = (job.stringName ?: "").split(" / ", limit = 2).let { it.getOrElse(0) { "" } to it.getOrElse(1) { "" } }
                    DetailLine("Montants", mains)
                    DetailLine("Travers", crosses)
                } else DetailLine("Cordage", job.stringName ?: "Cordage atelier")
                DetailLine("Prix", euro(job.price) + if (job.discount > 0) " (remise ${euro(job.discount)})" else "")
                DetailLine("Reçu", euroCents(job.receivedCents) + when {
                    job.dueCents == 0 -> ""
                    job.isReturned -> " · solde ${euroCents(-job.dueCents)}"
                    else -> " · reste ${euroCents(job.dueCents)}"
                })
            }
        }
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Step.entries.forEach { step ->
                val on = job.has(step)
                val enabled = step != Step.Rendu || job.isDone
                BigToggle(step, on, enabled, Modifier.weight(1f)) { onToggle(step) }
            }
        }
        Spacer(Modifier.height(10.dp))
        if (payment) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(received, { received = it; error = null }, Modifier.weight(1f), singleLine = true, label = { Text("Montant reçu (€)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), colors = fieldColors())
                PrimaryButton("OK", Modifier.width(80.dp)) {
                    onReceived(received.replace(',', '.').ifBlank { "0" }) { error = it }
                }
            }
            error?.let { Text(it, style = Type.label, color = p.paye, modifier = Modifier.padding(top = 4.dp)) }
            Spacer(Modifier.height(8.dp))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SecondaryButton("Modifier", Modifier.weight(1f), onClick = onEdit)
            SecondaryButton(if (payment) "Fermer" else "Paiement partiel", Modifier.weight(1f)) { payment = !payment }
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SecondaryButton("Fiche client", Modifier.weight(1f), onClick = onCustomer)
            if (onWhatsApp != null) {
                val first = job.customerName.substringBefore(' ')
                // Texte écrit par le serveur : le même que l'e-mail et le site.
                val text = job.readyMessage?.takeIf { job.isDone } ?: "Bonjour $first, "
                SecondaryButton(if (job.isDone) "Prévenir" else "WhatsApp", Modifier.weight(1f)) { onWhatsApp(text) }
            }
        }
        Spacer(Modifier.height(8.dp))
        SecondaryButton("Supprimer la pose", Modifier.fillMaxWidth(), color = p.paye) { confirmDelete = true }
    }

    if (confirmDelete) {
        Confirm("Supprimer la pose de ${job.customerName} ?", "La pose disparaît du plan, de l'historique et du solde. Si elle était faite, son cordage revient en stock.", "Supprimer",
            onConfirm = { confirmDelete = false; onDelete() }, onDismiss = { confirmDelete = false })
    }
}

@Composable
fun DetailLine(label: String, value: String) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = Type.small, color = p.muted)
        Spacer(Modifier.width(12.dp))
        Text(value, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink, textAlign = TextAlign.End, modifier = Modifier.weight(1f, fill = false))
    }
}

@Composable
fun BigToggle(step: Step, on: Boolean, enabled: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val p = LocalPalette.current
    val c = step.color()
    Row(
        modifier
            .height(52.dp)
            .background(if (on) c else p.surface)
            .border(1.dp, if (on) c else p.line)
            .clickable(enabled = enabled, onClick = onClick)
            .alpha(if (enabled) 1f else .4f),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(step.icon, null, tint = if (on) p.on else p.ink, modifier = Modifier.size(18.dp))
        Spacer(Modifier.size(6.dp))
        Text(step.label, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = if (on) p.on else p.ink)
    }
}

@Composable
fun SecondaryButton(text: String, modifier: Modifier = Modifier, color: androidx.compose.ui.graphics.Color? = null, onClick: () -> Unit) {
    val p = LocalPalette.current
    Box(
        modifier.height(48.dp).background(p.surface).border(1.dp, p.line).clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(text, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = color ?: p.ink)
    }
}

