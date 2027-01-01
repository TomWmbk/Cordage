package fr.cordage.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Inbox
import androidx.compose.material.icons.outlined.Tune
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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.cordage.app.data.Job
import fr.cordage.app.data.LowStock
import fr.cordage.app.data.Overview
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private fun count(n: Int, one: String, many: String) = "$n ${if (n > 1) many else one}"

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlanScreen(vm: AppViewModel, onOpenJob: (Job) -> Unit, onOpenRequests: () -> Unit, onOpenSettings: () -> Unit, onOpenStock: () -> Unit) {
    val p = LocalPalette.current
    val o = vm.overview
    val jobs = o?.jobs.orEmpty()
    // Une raquette compte dès son entrée au plan de travail, cordée ou non.
    val due = o?.dueCents ?: 0
    var filter by rememberSaveable { mutableStateOf<String?>(null) }
    val visible = when (filter) { "todo" -> jobs.filter { !it.isDone }; "due" -> jobs.filter { it.dueCents > 0 }; else -> jobs }
    val date = LocalDate.now().format(DateTimeFormatter.ofPattern("EEEE d MMMM", Locale.FRENCH)).replaceFirstChar { it.uppercase() }

    PullToRefreshBox(isRefreshing = vm.refreshing, onRefresh = { vm.refresh() }, modifier = Modifier.fillMaxSize()) {
        LazyColumn(contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 28.dp)) {
            item {
                ScreenHeader(date, "Plan de travail") {
                    IconButton(onClick = onOpenRequests) {
                        BadgedBox(badge = { if ((o?.pendingRequests ?: 0) > 0) Badge(containerColor = p.paye, contentColor = p.on) { Text("${o?.pendingRequests}") } }) {
                            Icon(Icons.Outlined.Inbox, "Demandes de cordage", tint = p.ink)
                        }
                    }
                    IconButton(onClick = onOpenSettings) { Icon(Icons.Outlined.Tune, "Réglages", tint = p.ink) }
                }
            }
            if (o == null) {
                item { Text("Chargement…", style = Type.body, color = p.muted, modifier = Modifier.padding(vertical = 20.dp)) }
                return@LazyColumn
            }
            if (o.lowStock.isNotEmpty()) item { LowStockLine(o.lowStock, onOpenStock) }
            item {
                // Toucher une case ne garde que ses raquettes ; la retoucher les remontre toutes.
                Row(Modifier.padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Tile("${jobs.count { !it.isDone }}", "À corder", p.ink, filter == "todo") { filter = if (filter == "todo") null else "todo" }
                    Tile(euroCents(-due), "À encaisser", if (due > 0) p.debt else p.ink, filter == "due") { filter = if (filter == "due") null else "due" }
                }
            }
            items(visible, key = { it.id }) { job -> JobCard(job, Modifier.animateItem(), onOpen = { onOpenJob(job) }) { vm.toggle(job, it) } }
            item {
                Text(
                    if (jobs.isEmpty()) "Rien sur le plan de travail. Le bouton + ajoute une nouvelle pose."
                    else if (visible.isEmpty()) "Aucune raquette ici. Touchez à nouveau la case pour tout revoir."
                    else "Une raquette faite, rendue et payée quitte le plan.",
                    style = Type.small, color = p.muted, modifier = Modifier.padding(top = 6.dp),
                )
            }
        }
    }
}

@Composable
private fun RowScope.Tile(value: String, label: String, color: Color, selected: Boolean, onClick: () -> Unit) {
    val p = LocalPalette.current
    Column(
        Modifier.weight(1f).clip(PanelShape).background(p.surface).border(if (selected) 2.dp else 1.dp, if (selected) p.ink else p.line, PanelShape)
            .selectable(selected, role = Role.Button, onClick = onClick).padding(horizontal = 14.dp, vertical = 10.dp),
    ) {
        Text(value, style = Type.big, color = color, maxLines = 1)
        Text(label, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.muted, maxLines = 1)
    }
}

// Tout se lit et se coche sur la carte. Toucher le nom ouvre la fiche, pour modifier ou saisir un acompte.
@Composable
fun JobCard(job: Job, modifier: Modifier = Modifier, onOpen: () -> Unit, onToggle: (Step) -> Unit) {
    val p = LocalPalette.current
    Column(modifier.fillMaxWidth().padding(bottom = 8.dp).clip(PanelShape).background(p.surface).border(1.dp, p.line, PanelShape).padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Pastille(job.progress)
            Column(Modifier.weight(1f).clickable(onClickLabel = "Ouvrir la fiche", onClick = onOpen)) {
                Text(job.customerName.uppercase(), style = Type.name, color = p.ink, maxLines = 3, overflow = TextOverflow.Ellipsis)
                Text("${job.sport} · ${job.tension.replace('.', ',')} kg", style = Type.small, color = p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(job.progress.label, style = Type.label, color = if (job.isReturned) p.rendu else if (job.isDone) p.fait else p.muted)
            }
            StepButtons(job.progress, onToggle = onToggle)
        }
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(listOf(job.stringName ?: "Cordage atelier", job.racket).filter { it.isNotBlank() }.joinToString(" · "), style = Type.small, color = p.muted, modifier = Modifier.weight(1f))
            Text(if (job.dueCents > 0) euroCents(-job.dueCents) else euro(job.price), style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = if (job.dueCents > 0) p.debt else p.muted)
        }
    }
}

@Composable
private fun LowStockLine(low: List<LowStock>, onOpen: () -> Unit) {
    val p = LocalPalette.current
    Row(
        Modifier.fillMaxWidth().padding(bottom = 14.dp).clip(PanelShape).background(p.debt.copy(alpha = .1f)).clickable(onClickLabel = "Ouvrir le stock", onClick = onOpen).heightIn(min = 48.dp).padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("Stock bas · " + low.joinToString(", ") { "${it.name} (${count(it.poses, "pose", "poses")})" }, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink, modifier = Modifier.weight(1f))
        Text("Voir", style = Type.small.copy(fontWeight = FontWeight.ExtraBold), color = p.debt)
    }
}

// Tension lisible de loin, cordage et longueur à couper. Deux colonnes dès que montants et travers diffèrent.
@Composable
fun TensionBlock(o: Overview?, job: Job) {
    val p = LocalPalette.current
    val tensions = job.tension.replace('.', ',').split('/')
    val names = (job.stringName ?: "Cordage atelier").split(" / ", limit = 2)
    val lengths = o?.lengths?.get(job.sport)
    fun reel(id: Int?, source: String?, cut: Int?): String? {
        // Une fois la raquette faite, la longueur est déjà coupée.
        if (source != "shop" || job.isDone) return null
        val left = o?.strings?.firstOrNull { it.id == id }?.longestCm
        return listOfNotNull(cut?.let { "Coupez ${metres(it)}" }, left?.let { "reste ${metres(it)}" }).joinToString(" · ").ifBlank { null }
    }
    val mainsReel = reel(job.stringId, job.stringSource, if (job.hybrid) lengths?.mainsCm else lengths?.fullCm)
    if (tensions.size == 1 && !job.hybrid) {
        Tension(tensions[0], 112.sp)
        StringLines(names[0], mainsReel)
        return
    }
    Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
        listOf(
            Triple("Montants", tensions[0], names[0] to mainsReel),
            Triple("Travers", tensions.getOrElse(1) { tensions[0] }, if (job.hybrid) names.getOrElse(1) { "" } to reel(job.crossStringId, job.crossStringSource, lengths?.crossesCm) else null),
        ).forEach { (label, tension, string) ->
            Column(Modifier.weight(1f)) {
                Text(label, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.panelAccent)
                Tension(tension, if (tensions.any { it.length > 2 }) 58.sp else 72.sp)
                if (string != null) StringLines(string.first, string.second)
            }
        }
    }
}

@Composable
private fun Tension(value: String, size: TextUnit) {
    val p = LocalPalette.current
    Row {
        Text(value, style = Type.title.copy(fontSize = size, lineHeight = size), color = p.onPanel, maxLines = 1, modifier = Modifier.alignByBaseline())
        Text(" kg", style = Type.big, color = p.panelMuted, modifier = Modifier.alignByBaseline())
    }
}

@Composable
private fun StringLines(name: String, reel: String?) {
    val p = LocalPalette.current
    Column {
        Text(name, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.onPanel)
        if (reel != null) Text(reel, style = Type.small, color = p.panelMuted)
    }
}

@Composable
fun JobScreen(
    o: Overview?,
    job: Job,
    onBack: () -> Unit,
    onToggle: (Step) -> Unit,
    onCustomer: () -> Unit,
    onWhatsApp: ((String) -> Unit)?,
    onEdit: () -> Unit,
    onReceived: (String, onDone: () -> Unit, onError: (String) -> Unit) -> Unit,
    onDelete: () -> Unit,
) {
    val p = LocalPalette.current
    var payment by remember { mutableStateOf(false) }
    var received by remember(job.id, job.receivedCents) { mutableStateOf(if (job.receivedCents > 0) fmtMoney(job.receivedCents) else "") }
    var error by remember { mutableStateOf<String?>(null) }
    var confirmDelete by remember { mutableStateOf(false) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).imePadding()) {
        PanelHeader(onBack, "Modifier", onEdit) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                Column(Modifier.weight(1f)) {
                    Text(job.customerName.uppercase(), style = Type.title, color = p.onPanel)
                    Text(listOfNotNull(job.sport, job.racket.ifBlank { null }, "hybride".takeIf { job.hybrid }).joinToString(" · "), style = Type.body, color = p.panelMuted)
                }
                Pastille(job.progress, 64.dp, onPanel = true)
            }
            TensionBlock(o, job)
        }
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            StepButtons(job.progress, large = true, onToggle = onToggle)
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text(if (job.dueCents == 0) "Tout est réglé" else "À encaisser", style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.ink)
                    val price = listOfNotNull("Prix ${euro(job.price)}", if (job.discount > 0) "remise ${euro(job.discount)}" else null, if (job.receivedCents > 0) "reçu ${euroCents(job.receivedCents)}" else null)
                    Text(price.joinToString(" · "), style = Type.small, color = p.muted)
                }
                if (job.dueCents > 0) Text(euroCents(-job.dueCents), style = Type.title.copy(fontSize = 44.sp), color = p.debt)
            }
            if (payment) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Field("Total reçu (€)", received, { received = it; error = null }, Modifier.weight(1f), KeyboardType.Decimal)
                    PrimaryButton("OK", Modifier.width(84.dp).padding(top = 6.dp)) { onReceived(received.replace(',', '.').ifBlank { "0" }, { payment = false }) { error = it } }
                }
                error?.let { Text(it, style = Type.small, color = p.debt) }
            } else LinkText(if (job.receivedCents > 0) "Corriger le montant reçu" else "Saisir un acompte") { payment = true }

            if (onWhatsApp != null) {
                val message = job.readyMessage?.takeIf { job.isDone && !job.isReturned }
                Panel {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text(message ?: "Écrire à ${job.customerName}", style = Type.body.copy(fontSize = 14.sp), color = p.ink)
                        if (message != null) PrimaryButton("Prévenir sur WhatsApp") { onWhatsApp(message) }
                        else SecondaryButton("Ouvrir WhatsApp", Modifier.fillMaxWidth()) { onWhatsApp("Bonjour ${job.customerName.substringBefore(' ')}, ") }
                    }
                }
            } else if (job.isDone && !job.isReturned) Text("Ajoutez son numéro dans sa fiche pour le prévenir sur WhatsApp.", style = Type.small, color = p.muted)
            Row(horizontalArrangement = Arrangement.spacedBy(28.dp)) {
                LinkText("Fiche client", onClick = onCustomer)
                LinkText("Supprimer la pose", p.debt) { confirmDelete = true }
            }
        }
    }

    if (confirmDelete) {
        Confirm("Supprimer la pose de ${job.customerName} ?", "La pose disparaît du plan, de l'historique et du solde. Si elle était faite, son cordage revient en stock.", "Supprimer",
            onConfirm = { confirmDelete = false; onDelete() }, onDismiss = { confirmDelete = false })
    }
}
