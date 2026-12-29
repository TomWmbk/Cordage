package fr.cordage.app.ui

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Inbox
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.cordage.app.data.Job
import fr.cordage.app.data.Overview
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private fun dueLabel(job: Job) = if (job.dueCents > 0) "${euroCents(job.dueCents)} à régler" else "déjà payée"
private fun count(n: Int, one: String, many: String) = "$n ${if (n > 1) many else one}"

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlanScreen(vm: AppViewModel, onOpenJob: (Job) -> Unit, onOpenRequests: () -> Unit, onOpenSettings: () -> Unit) {
    val p = LocalPalette.current
    val o = vm.overview
    val jobs = o?.jobs.orEmpty()
    // La plus ancienne d'abord : c'est la file d'attente de l'atelier.
    val todo = jobs.filter { !it.isDone }.sortedBy { it.createdAt }
    val ready = jobs.filter { it.isDone && !it.isReturned }
    val unpaid = jobs.filter { it.isReturned && !it.isPaid }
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
            item { TodoPanel(o, todo, vm.busy, onOpenJob) { done -> vm.advance(done, listOf("isDone"), if (done.size == 1) "Raquette de ${done[0].customerName} faite" else "${done.size} raquettes faites") } }
            if (ready.isNotEmpty()) {
                item { StageTitle("À rendre", "${ready.size}", p.fait, p.muted) }
                items(ready, key = { "r${it.id}" }) { job ->
                    JobLine(job, "${job.sport} · ${dueLabel(job)}", "Rendre", job.id !in vm.busy, Modifier.animateItem(), { onOpenJob(job) }) {
                        vm.advance(listOf(job), listOf("isReturned"), "Raquette de ${job.customerName} rendue")
                    }
                }
            }
            if (unpaid.isNotEmpty()) {
                item { StageTitle("À encaisser", euroCents(-unpaid.sumOf { it.dueCents }), p.rendu, p.debt) }
                items(unpaid, key = { "e${it.id}" }) { job ->
                    JobLine(job, "${job.sport} · rendue, non payée", "Encaisser ${euroCents(job.dueCents)}", job.id !in vm.busy, Modifier.animateItem(), { onOpenJob(job) }) {
                        vm.advance(listOf(job), listOf("isPaid"), "${euroCents(job.dueCents)} encaissés pour ${job.customerName}")
                    }
                }
            }
        }
    }
}

@Composable
private fun StageTitle(title: String, value: String, dot: Color, valueColor: Color) {
    val p = LocalPalette.current
    Row(Modifier.padding(top = 24.dp, bottom = 2.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(Modifier.size(12.dp).background(dot, CircleShape))
        Text(title.uppercase(), style = Type.name.copy(fontSize = 22.sp), color = p.ink)
        Text(value, style = Type.body.copy(fontWeight = FontWeight.Bold), color = valueColor)
    }
}

@Composable
private fun JobLine(job: Job, detail: String, action: String, enabled: Boolean, modifier: Modifier, onOpen: () -> Unit, onAction: () -> Unit) {
    val p = LocalPalette.current
    Column(modifier) {
        Row(Modifier.fillMaxWidth().heightIn(min = 66.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f).clickable(onClick = onOpen).padding(vertical = 8.dp)) {
                Text(job.customerName, style = Type.body.copy(fontSize = 16.sp, fontWeight = FontWeight.ExtraBold), color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(detail, style = Type.small, color = p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            SecondaryButton(action, enabled = enabled, onClick = onAction)
        }
        HorizontalDivider(color = p.line)
    }
}

// Raquettes à corder : une seule en grand, les autres en petit. On touche un nom pour l'agrandir,
// on coche plusieurs raquettes pour les marquer faites ensemble.
@Composable
fun TodoPanel(o: Overview, todo: List<Job>, busy: Set<Int>, onOpenJob: (Job) -> Unit, initialSelection: Set<Int> = emptySet(), onDone: (List<Job>) -> Unit) {
    val p = LocalPalette.current
    var openId by rememberSaveable { mutableStateOf<Int?>(null) }
    var picked by remember { mutableStateOf(initialSelection) }
    val open = todo.firstOrNull { it.id == openId } ?: todo.firstOrNull()
    val selection = todo.filter { it.id in picked }

    Column(Modifier.fillMaxWidth().clip(PanelShape).background(p.panel).animateContentSize()) {
        if (open == null) {
            Column(Modifier.padding(20.dp)) {
                Text("RIEN À CORDER", style = Type.big, color = p.onPanel)
                Text("Le bouton + ajoute une nouvelle pose.", style = Type.small, color = p.panelMuted, modifier = Modifier.padding(top = 4.dp))
            }
            return@Column
        }
        Text(count(todo.size, "raquette à corder", "raquettes à corder"), style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.panelAccent, modifier = Modifier.padding(start = 20.dp, top = 16.dp, end = 20.dp))
        todo.forEachIndexed { index, job ->
            if (index > 0) HorizontalDivider(color = p.panelLine)
            val pick: (@Composable () -> Unit)? = if (todo.size < 2) null else {
                { PickBox(job, job.id in picked) { on -> picked = if (on) picked + job.id else picked - job.id } }
            }
            if (job.id == open.id) OpenJob(o, job, pick, enabled = job.id !in busy, showButton = selection.isEmpty(), onOpen = { onOpenJob(job) }) { onDone(listOf(job)) }
            else SmallJob(job, pick) { openId = job.id }
        }
        if (selection.isNotEmpty()) {
            HorizontalDivider(color = p.panelLine)
            Column(Modifier.padding(20.dp)) {
                AccentButton(if (selection.size == 1) "Marquer 1 raquette faite" else "Marquer ${selection.size} raquettes faites", enabled = selection.none { it.id in busy }) {
                    onDone(selection)
                    picked = emptySet()
                }
            }
        }
    }
}

@Composable
private fun PickBox(job: Job, on: Boolean, onChange: (Boolean) -> Unit) {
    val p = LocalPalette.current
    Box(
        Modifier.size(48.dp).toggleable(on, role = Role.Checkbox, onValueChange = onChange).semantics { contentDescription = "Sélectionner ${job.customerName}" },
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.size(26.dp).clip(ButtonShape).background(if (on) p.panelAccent else Color.Transparent).border(2.dp, if (on) p.panelAccent else p.panelMuted, ButtonShape), contentAlignment = Alignment.Center) {
            if (on) Icon(Icons.Outlined.Check, null, tint = p.onPanelAccent, modifier = Modifier.size(20.dp))
        }
    }
}

@Composable
private fun SmallJob(job: Job, pick: (@Composable () -> Unit)?, onExpand: () -> Unit) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth().heightIn(min = 68.dp).padding(end = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Row(
            Modifier.weight(1f).clickable(onClickLabel = "Agrandir", onClick = onExpand).padding(start = 20.dp, top = 12.dp, bottom = 12.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text(job.tension.replace('.', ','), style = Type.big.copy(fontSize = if (job.tension.length > 5) 20.sp else 28.sp), color = p.onPanel, maxLines = 1, modifier = Modifier.width(72.dp))
            Column(Modifier.weight(1f)) {
                Text(job.customerName, style = Type.body.copy(fontSize = 16.sp, fontWeight = FontWeight.ExtraBold), color = p.onPanel, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text("${job.sport} · ${job.stringName ?: "Cordage atelier"}", style = Type.small, color = p.panelMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        pick?.invoke()
    }
}

@Composable
private fun OpenJob(o: Overview, job: Job, pick: (@Composable () -> Unit)?, enabled: Boolean, showButton: Boolean, onOpen: () -> Unit, onDone: () -> Unit) {
    val p = LocalPalette.current
    Box(Modifier.fillMaxWidth().clipToBounds()) {
        if (!job.tension.contains('/')) RacketHead(Modifier.align(Alignment.CenterEnd).offset(x = 58.dp, y = 22.dp).size(200.dp, 250.dp))
        Column(Modifier.padding(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.Top) {
                Column(Modifier.weight(1f).clickable(onClickLabel = "Ouvrir la fiche", onClick = onOpen)) {
                    Text(job.customerName.uppercase(), style = Type.title.copy(fontSize = 30.sp, lineHeight = 32.sp), color = p.onPanel)
                    Text(listOf(job.sport, job.racket).filter { it.isNotBlank() }.joinToString(" · "), style = Type.body, color = p.panelMuted)
                }
                if (pick != null) Box(Modifier.offset(x = 12.dp)) { pick() }
            }
            TensionBlock(o, job)
            Text(dueLabel(job).replaceFirstChar { it.uppercase() }, style = Type.body, color = p.panelMuted)
            if (showButton) AccentButton("Raquette faite", enabled = enabled, onClick = onDone)
        }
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
private fun RacketHead(modifier: Modifier) {
    val p = LocalPalette.current
    Canvas(modifier) {
        rotate(24f) {
            val frame = Rect(Offset(size.width * .14f, size.height * .06f), Size(size.width * .72f, size.height * .84f))
            val head = Path().apply { addOval(frame) }
            clipPath(head) {
                val step = 11.dp.toPx()
                var x = frame.left
                while (x < frame.right) { drawLine(p.panelLine, Offset(x, frame.top), Offset(x, frame.bottom), 1.dp.toPx()); x += step }
                var y = frame.top
                while (y < frame.bottom) { drawLine(p.panelLine, Offset(frame.left, y), Offset(frame.right, y), 1.dp.toPx()); y += step }
            }
            drawOval(p.panelLine, frame.topLeft, frame.size, style = Stroke(8.dp.toPx()))
        }
    }
}

@Composable
fun JobScreen(
    o: Overview?,
    job: Job,
    busy: Boolean,
    onBack: () -> Unit,
    onAdvance: (List<String>, String) -> Unit,
    onUndo: (String) -> Unit,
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
            Column {
                Text(job.customerName.uppercase(), style = Type.title, color = p.onPanel)
                Text(listOfNotNull(job.sport, job.racket.ifBlank { null }, "hybride".takeIf { job.hybrid }).joinToString(" · "), style = Type.body, color = p.panelMuted)
            }
            TensionBlock(o, job)
        }
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Row(Modifier.fillMaxWidth()) {
                Milestone(if (job.isDone) "Faite" else "À corder", job.isDone, !job.isReturned && !busy) { onUndo("isDone") }
                Milestone(if (job.isPaid) "Payée" else "À payer", job.isPaid, !busy) { onUndo("isPaid") }
                Milestone(if (job.isReturned) "Rendue" else "À rendre", job.isReturned, !busy) { onUndo("isReturned") }
            }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text(if (job.dueCents == 0) "Tout est réglé" else if (job.isReturned) "Solde" else "Reste à régler", style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.ink)
                    val price = listOfNotNull("Prix ${euro(job.price)}", if (job.discount > 0) "remise ${euro(job.discount)}" else null, if (job.receivedCents > 0) "reçu ${euroCents(job.receivedCents)}" else null)
                    Text(price.joinToString(" · "), style = Type.small, color = p.muted)
                }
                if (job.dueCents > 0) Text(euroCents(if (job.isReturned) -job.dueCents else job.dueCents), style = Type.title.copy(fontSize = 44.sp), color = if (job.isReturned) p.debt else p.ink)
            }
            when {
                !job.isDone -> PrimaryButton("Raquette faite", enabled = !busy) { onAdvance(listOf("isDone"), "Raquette de ${job.customerName} faite") }
                !job.isReturned && job.isPaid -> PrimaryButton("Raquette rendue", enabled = !busy) { onAdvance(listOf("isReturned"), "Raquette de ${job.customerName} rendue") }
                !job.isReturned -> Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    PrimaryButton("Payée et rendue", Modifier.weight(1f), enabled = !busy) { onAdvance(listOf("isPaid", "isReturned"), "Raquette de ${job.customerName} payée et rendue") }
                    SecondaryButton("Rendue, à payer", Modifier.weight(1f).heightIn(min = 52.dp), enabled = !busy) { onAdvance(listOf("isReturned"), "Raquette de ${job.customerName} rendue") }
                }
                !job.isPaid -> PrimaryButton("Encaisser ${euroCents(job.dueCents)}", enabled = !busy) { onAdvance(listOf("isPaid"), "${euroCents(job.dueCents)} encaissés pour ${job.customerName}") }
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

// Une étape cochée par erreur se décoche en la touchant, après confirmation.
@Composable
private fun androidx.compose.foundation.layout.RowScope.Milestone(label: String, done: Boolean, enabled: Boolean, onUndo: () -> Unit) {
    val p = LocalPalette.current
    var confirm by remember { mutableStateOf(false) }
    Column(
        Modifier.weight(1f).clickable(enabled = done && enabled, onClickLabel = "Annuler cette étape") { confirm = true }.padding(vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(Modifier.size(28.dp).clip(CircleShape).background(if (done) p.fait else Color.Transparent).border(3.dp, if (done) p.fait else p.muted, CircleShape), contentAlignment = Alignment.Center) {
            if (done) Icon(Icons.Outlined.Check, null, tint = p.on, modifier = Modifier.size(18.dp))
        }
        Text(label, style = Type.body.copy(fontWeight = FontWeight.Bold), color = if (done) p.ink else p.muted, textAlign = TextAlign.Center)
    }
    if (confirm) Confirm("Décocher « $label » ?", "La raquette revient à l'étape d'avant.", "Décocher", onConfirm = { confirm = false; onUndo() }, onDismiss = { confirm = false })
}
