package fr.cordage.app.ui

import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import kotlin.math.roundToInt
import fr.cordage.app.data.Customer
import fr.cordage.app.data.Reel
import fr.cordage.app.data.StatsFilter
import fr.cordage.app.data.TimePoint
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

private val PERIODS = listOf("1m" to "1 mois", "6m" to "6 mois", "12m" to "1 an", "all" to "Tout")
private val STATES = listOf("todo" to "À corder", "ready-unpaid" to "Prêtes non payées", "ready-paid" to "Prêtes payées", "returned-unpaid" to "Rendues non payées", "closed" to "Rendues et payées")

fun shortDate(iso: String): String = runCatching {
    OffsetDateTime.parse(iso).format(DateTimeFormatter.ofPattern("d MMM yy", Locale.FRENCH))
}.getOrDefault(iso.take(10))

private fun daysSince(iso: String?): Long? = iso?.let {
    runCatching { ChronoUnit.DAYS.between(OffsetDateTime.parse(it).toLocalDate(), LocalDate.now()) }.getOrNull()
}

@Composable
fun LoginScreen(vm: AppViewModel) {
    val p = LocalPalette.current
    var server by remember { mutableStateOf(vm.session.server.ifBlank { if (fr.cordage.app.BuildConfig.DEBUG) "http://10.0.2.2:3000" else "https://gestion-cordage.com" }) }
    var username by remember { mutableStateOf(vm.session.username) }
    var password by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    val submit = {
        loading = true; error = null
        vm.login(server, username, password) { error = it; loading = false }
        Unit
    }
    Column(
        Modifier.fillMaxSize().background(p.bg).statusBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text("CORDAGE", style = Type.title.copy(fontSize = Type.title.fontSize * 1.4f), color = p.ink)
        Text("Le carnet de l'atelier.", style = Type.body, color = p.muted, modifier = Modifier.padding(bottom = 28.dp))
        Text("Adresse du site", style = Type.label, color = p.ink)
        OutlinedTextField(server, { server = it }, Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 12.dp), singleLine = true, colors = fieldColors(), shape = ButtonShape,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Next))
        Text("Identifiant", style = Type.label, color = p.ink)
        OutlinedTextField(username, { username = it }, Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 12.dp), singleLine = true, colors = fieldColors(), shape = ButtonShape,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next))
        Text("Mot de passe", style = Type.label, color = p.ink)
        OutlinedTextField(password, { password = it }, Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 16.dp), singleLine = true, colors = fieldColors(), shape = ButtonShape,
            visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done))
        error?.let { Text(it, style = Type.small, color = p.debt, modifier = Modifier.padding(bottom = 12.dp)) }
        PrimaryButton(if (loading) "Connexion…" else "Se connecter", enabled = !loading && username.isNotBlank() && password.isNotBlank(), onClick = submit)
        Text("Même compte cordeur que sur le site.", style = Type.small, color = p.muted, modifier = Modifier.padding(top = 12.dp))
    }
}

@Composable
fun ClientsScreen(vm: AppViewModel, onOpen: (Customer) -> Unit) {
    val p = LocalPalette.current
    var query by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf<String?>("all") }
    val all = vm.overview?.customers.orEmpty()
    val customers = all
        .filter { it.fullName.contains(query.trim(), ignoreCase = true) || (it.phone ?: "").contains(query.trim()) }
        .filter { filter == "all" || it.balanceCents < 0 }
    LazyColumn(contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 28.dp)) {
        item {
            ScreenHeader(null, "Clients")
            OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth(), singleLine = true, colors = fieldColors(), shape = ButtonShape,
                placeholder = { Text("Nom ou téléphone") }, leadingIcon = { Icon(Icons.Outlined.Search, null, tint = p.muted) })
            Tabs(listOf("all" to "Tous ${all.size}", "due" to "À encaisser ${all.count { it.balanceCents < 0 }}"), filter) { filter = it }
        }
        items(customers, key = { it.id }) { c ->
            Row(Modifier.fillMaxWidth().heightIn(min = 68.dp).clickable { onOpen(c) }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(c.fullName, style = Type.body.copy(fontSize = 16.sp, fontWeight = FontWeight.ExtraBold), color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    val last = daysSince(c.lastJobAt)?.let { if (it == 0L) "aujourd'hui" else "il y a $it j" } ?: "aucune pose"
                    Text("${c.sport} · ${c.jobCount} pose${if (c.jobCount > 1) "s" else ""} · $last", style = Type.small, color = p.muted, maxLines = 1)
                }
                if (c.balanceCents != 0) Text(signedCents(c.balanceCents), style = Type.big, color = if (c.balanceCents < 0) p.debt else p.fait)
            }
            HorizontalDivider(color = p.line)
        }
        if (customers.isEmpty()) item { Text(if (all.isEmpty()) "Un client est créé à sa première pose." else "Aucun client trouvé.", style = Type.body, color = p.muted, modifier = Modifier.padding(vertical = 16.dp)) }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ClientDetailScreen(vm: AppViewModel, start: Customer, onBack: () -> Unit, onNewJob: (Customer) -> Unit, onWhatsApp: (String) -> Unit, onCall: (String) -> Unit) {
    val p = LocalPalette.current
    LaunchedEffect(start.id) { vm.openCustomer(start.id) }
    val summary = vm.overview?.customers?.firstOrNull { it.id == start.id } ?: start
    val detail = vm.customer?.takeIf { it.id == summary.id }
    val unpaid = vm.overview?.jobs.orEmpty().filter { it.customerId == summary.id && it.isReturned && !it.isPaid }
    var sheet by remember { mutableStateOf<String?>(null) }
    var confirmDelete by remember { mutableStateOf(false) }
    val jobs = detail?.jobs.orEmpty()
    LazyColumn(contentPadding = PaddingValues(bottom = 32.dp)) {
        item {
            PanelHeader(onBack, if (detail != null) "Modifier" else null, { sheet = "edit" }) {
                Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Column(Modifier.weight(1f)) {
                        Text(summary.fullName.uppercase(), style = Type.title, color = p.onPanel)
                        Text("${summary.sport} · ${summary.jobCount} raquette${if (summary.jobCount > 1) "s" else ""}", style = Type.body, color = p.panelMuted)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(signedCents(summary.balanceCents), style = Type.title.copy(fontSize = 48.sp, lineHeight = 48.sp), color = if (summary.balanceCents < 0) p.panelDebt else if (summary.balanceCents > 0) p.panelAccent else p.onPanel)
                        Text(if (summary.balanceCents > 0) "Crédit" else "Solde", style = Type.small, color = p.panelMuted)
                    }
                }
                if (unpaid.isNotEmpty()) {
                    val due = euroCents(unpaid.sumOf { it.dueCents })
                    AccentButton("Encaisser $due", enabled = unpaid.none { it.id in vm.busy }) { vm.advance(unpaid, listOf("isPaid"), "$due encaissés pour ${summary.fullName}") }
                }
                if (summary.phone != null) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    SecondaryButton("WhatsApp", Modifier.weight(1f), color = p.onPanel) { onWhatsApp(summary.phone) }
                    SecondaryButton("Appeler", Modifier.weight(1f), color = p.onPanel) { onCall(summary.phone) }
                }
            }
        }
        item {
            Column(Modifier.padding(horizontal = 20.dp).padding(top = 20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                val racket = listOfNotNull(summary.lastRacketBrand, summary.lastRacketModel).joinToString(" ")
                if (racket.isNotBlank()) Row(verticalAlignment = Alignment.Bottom) {
                    Column(Modifier.weight(1f)) {
                        Text("D'habitude", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.muted)
                        Text(racket, style = Type.body.copy(fontSize = 17.sp, fontWeight = FontWeight.ExtraBold), color = p.ink)
                        jobs.firstOrNull()?.stringName?.let { Text(it, style = Type.small, color = p.muted) }
                    }
                    (summary.lastTension ?: summary.defaultTension)?.let { Text("${it.replace('.', ',')} kg", style = Type.title, color = p.ink) }
                }
                PrimaryButton(if (racket.isNotBlank()) "Refaire la même pose" else "Nouvelle pose") { onNewJob(summary) }
                val curve = jobs.filter { it.sport == summary.sport }.reversed().mapNotNull { it.tension.substringBefore('/').toDoubleOrNull() }
                if (curve.distinct().size >= 2) Column {
                    Text("Tension au fil du temps", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.muted)
                    TensionCurve(curve)
                }
                Spacer(Modifier.height(4.dp))
                SectionTitle("Historique")
                if (detail == null) Text("Chargement…", style = Type.body, color = p.muted)
            }
        }
        items(jobs, key = { it.id }) { j ->
            Column(Modifier.padding(horizontal = 20.dp)) {
                Row(Modifier.fillMaxWidth().heightIn(min = 64.dp).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("${shortDate(j.createdAt)} · ${j.tension.replace('.', ',')} kg", style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
                        Text(listOfNotNull(j.racket, j.stringName).joinToString(" · "), style = Type.small, color = p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        val state = if (!j.isDone) "À corder" else if (!j.isReturned) "À rendre" else if (j.isPaid) "Payée" else "Rendue, non payée"
                        Text(state, style = Type.small.copy(fontWeight = FontWeight.Bold), color = if (j.isReturned && !j.isPaid) p.debt else p.muted)
                    }
                    Text(euro(j.price), style = Type.body.copy(fontSize = 16.sp, fontWeight = FontWeight.ExtraBold), color = if (j.isReturned && !j.isPaid) p.debt else p.ink)
                }
                HorizontalDivider(color = p.line)
            }
        }
        if (detail != null) item {
            Column(Modifier.padding(horizontal = 20.dp, vertical = 16.dp)) {
                detail.email?.let { Text(it, style = Type.small, color = p.muted) }
                if (detail.linked) Text("Compte joueur lié : il voit ses poses sur le site.", style = Type.small, color = p.muted)
                Row(horizontalArrangement = Arrangement.spacedBy(28.dp)) {
                    if (detail.linked) LinkText("Délier le compte") { vm.unlinkCustomer(detail.id) } else LinkText("Lier un compte joueur") { sheet = "invite" }
                    LinkText("Supprimer le client", p.debt) { confirmDelete = true }
                }
            }
        }
    }

    if (sheet != null && detail != null) {
        ModalBottomSheet(onDismissRequest = { sheet = null }, containerColor = p.bg, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
            // Fiche enregistrée : retour à la liste, déjà rechargée.
            if (sheet == "edit") CustomerEditSheet(vm, detail) { sheet = null; onBack() } else InviteSheet(vm, detail) { sheet = null }
        }
    }
    if (confirmDelete) {
        Confirm("Supprimer ${summary.fullName} ?", "Sa fiche et ses ${summary.jobCount} poses seront effacées.", "Supprimer",
            onConfirm = { confirmDelete = false; vm.deleteCustomer(summary.id, onBack) }, onDismiss = { confirmDelete = false })
    }
}

@Composable
private fun TensionCurve(values: List<Double>) {
    val p = LocalPalette.current
    if (values.size < 2) return
    val min = values.min() - 0.5
    val max = values.max() + 0.5
    Canvas(Modifier.fillMaxWidth().height(56.dp).padding(top = 10.dp)) {
        val step = size.width / (values.size - 1)
        val points = values.mapIndexed { i, v -> Offset(i * step, (size.height * (1 - (v - min) / (max - min))).toFloat()) }
        points.zipWithNext().forEach { (a, b) -> drawLine(p.rendu, a, b, strokeWidth = 5f, cap = StrokeCap.Round) }
        points.forEach { drawCircle(p.rendu, 7f, it) }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StockScreen(vm: AppViewModel) {
    val p = LocalPalette.current
    LaunchedEffect(Unit) { vm.loadStock() }
    var open by remember { mutableStateOf<Int?>(null) }
    var adding by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<Reel?>(null) }
    var creating by remember { mutableStateOf(false) }
    // Ce qui manque bientôt d'abord ; les cordages retirés de la vente à la fin.
    val reels = vm.stock?.sortedWith(compareBy({ !it.isInStock }, { it.remaining == null }, { it.remaining }))
    val urgent = reels?.firstOrNull()?.takeIf { it.isInStock && it.remaining != null && it.remaining < 5 }
    LazyColumn(contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 28.dp)) {
        item { ScreenHeader(null, "Stock") { SecondaryButton("Nouveau cordage") { creating = true } } }
        if (reels == null) item { Text("Chargement…", style = Type.body, color = p.muted) }
        if (urgent != null) item { UrgentReel(urgent, { adding = false; open = urgent.id }) { adding = true; open = urgent.id } }
        items(reels.orEmpty().filter { it.id != urgent?.id }, key = { it.id }) { ReelRow(it) { adding = false; open = it.id } }
        if (reels?.isEmpty() == true) item { PrimaryButton("Ajouter un premier cordage") { creating = true } }
    }

    if (open != null || editing != null || creating) {
        ModalBottomSheet(
            onDismissRequest = { open = null; editing = null; creating = false },
            containerColor = p.bg, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        ) {
            when {
                creating -> ReferenceSheet(vm, null) { creating = false }
                editing != null -> ReferenceSheet(vm, editing) { editing = null }
                else -> ReelSheet(vm, open!!, adding, onEdit = { editing = it; open = null }) { open = null }
            }
        }
    }
}

private fun Reel.ratio() = if (remainingCm != null && lengthCm > 0) remainingCm.toFloat() / lengthCm else 0f
private fun Reel.poses() = "environ $remaining pose${if ((remaining ?: 0) > 1) "s" else ""}"
private fun Reel.rupture(): String? = if (remaining == null || remaining == 0 || jobsPerWeek <= 0) null
    else "Rupture vers le ${LocalDate.now().plusDays((remaining / jobsPerWeek * 7).toLong()).format(DateTimeFormatter.ofPattern("d MMMM", Locale.FRENCH))}"

@Composable
private fun Metres(cm: Int, size: androidx.compose.ui.unit.TextUnit, color: androidx.compose.ui.graphics.Color, unit: androidx.compose.ui.graphics.Color) {
    Row {
        Text(metresValue(cm), style = Type.title.copy(fontSize = size, lineHeight = size), color = color, modifier = Modifier.alignByBaseline(), maxLines = 1)
        Text(" m", style = Type.name, color = unit, modifier = Modifier.alignByBaseline())
    }
}

@Composable
private fun UrgentReel(r: Reel, onOpen: () -> Unit, onAdd: () -> Unit) {
    val p = LocalPalette.current
    Column(Modifier.fillMaxWidth().padding(bottom = 10.dp).clip(PanelShape).background(p.panel).clickable(onClick = onOpen).padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(if (r.remaining == 0) "Rupture" else "Bientôt vide", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.panelDebt)
            r.rupture()?.let { Text(it, style = Type.small, color = p.panelMuted) }
        }
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f)) {
                Text(r.name.uppercase(), style = Type.big, color = p.onPanel)
                Text("${r.sport ?: "Tous sports"} · ${r.poses()}", style = Type.small, color = p.panelMuted)
            }
            Metres(r.remainingCm ?: 0, 54.sp, p.onPanel, p.panelMuted)
        }
        Gauge(r.ratio(), p.panelDebt, p.panelLine)
        AccentButton("Ajouter une bobine", onClick = onAdd)
    }
}

@Composable
private fun ReelRow(r: Reel, onClick: () -> Unit) {
    val p = LocalPalette.current
    val low = r.remaining != null && r.remaining < 5
    Column(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f)) {
                Text(r.name, style = Type.body.copy(fontSize = 16.sp, fontWeight = FontWeight.ExtraBold), color = if (r.isInStock) p.ink else p.muted)
                Text(listOfNotNull(r.sport ?: "Tous sports", if (r.remaining != null) r.poses() else null, euro(r.price), if (r.isInStock) null else "hors vente").joinToString(" · "), style = Type.small, color = p.muted)
            }
            if (r.remainingCm != null) Metres(r.remainingCm, 36.sp, if (low) p.debt else p.ink, p.muted) else Text("Non suivi", style = Type.small, color = p.muted)
        }
        if (r.remainingCm != null) Gauge(r.ratio(), if (low) p.debt else p.fait, p.line)
        Spacer(Modifier.height(6.dp))
        HorizontalDivider(color = p.line)
    }
}

// Même encadré que sur le site : période, sport, chiffres puis parcours des raquettes.
@Composable
fun StatsScreen(vm: AppViewModel, onOpenCustomer: (Int) -> Unit) {
    val p = LocalPalette.current
    // Chaque ouverture repart sur « Tout ».
    LaunchedEffect(Unit) { vm.loadStats(StatsFilter()) }
    val s = vm.stats
    val filter = vm.statsFilter
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp).padding(bottom = 32.dp)) {
        ScreenHeader(null, "Stats")
        if (s == null) {
            Text("Chargement…", style = Type.body, color = p.muted)
            return@Column
        }
        Tabs(PERIODS + s.years.map { it.toString() to it.toString() }, filter.period) { vm.loadStats(filter.copy(period = it ?: "all")) }
        Tabs(listOf<Pair<String?, String>>(null to "Tous") + SPORTS.map { it to it }, filter.sport) { vm.loadStats(filter.copy(sport = it)) }
        Spacer(Modifier.height(12.dp))

        val count = { key: String -> s.states.firstOrNull { it.state == key }?.count ?: 0 }
        Panel(padding = 0.dp) {
            Column {
                Column(Modifier.fillMaxWidth().background(p.panel).padding(20.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
                    Column {
                        Text("Bénéfice", style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.panelMuted)
                        Text(euro(s.margin), style = Type.title.copy(fontSize = 64.sp, lineHeight = 66.sp), color = p.onPanel, maxLines = 1)
                        Text("Encaissé moins ${euro(s.costs)} de cordage", style = Type.small, color = p.panelMuted)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Figure(euro(s.revenue), "Encaissé")
                        Figure("${s.volume}", "Faites")
                        Figure(euro(if (s.debt > 0) -s.debt else 0.0), "À encaisser", if (s.debt > 0) p.panelDebt else null)
                    }
                }
                Column(Modifier.padding(horizontal = 20.dp).padding(top = 4.dp, bottom = 10.dp)) {
                    Tabs(listOf(null to "Toutes ${count("todo") + count("done")}", "done" to "Faites ${count("done")}"), filter.state) { vm.loadStats(filter.copy(state = it)) }
                    STATES.forEach { (key, label) ->
                        val on = filter.state == key
                        Row(
                            Modifier.fillMaxWidth().heightIn(min = 46.dp).selectable(on, role = Role.Button) { vm.loadStats(filter.copy(state = if (on) null else key)) }
                                .alpha(if (filter.state == null || on || filter.state == "done" && key != "todo") 1f else .55f),
                            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp),
                        ) {
                            StateDot(key)
                            Text(label, style = Type.body.copy(fontWeight = if (on) FontWeight.ExtraBold else FontWeight.SemiBold), color = p.ink, modifier = Modifier.weight(1f))
                            Text("${count(key)}", style = Type.big, color = if (key == "returned-unpaid" && count(key) > 0) p.debt else p.ink)
                        }
                    }
                }
            }
        }
        Text(listOfNotNull(
            if (s.average > 0) "Prix moyen ${euro(s.average)}" else null,
            "${s.customers} client${if (s.customers > 1) "s" else ""}",
            if (s.upcoming > 0) "${euro(s.upcoming)} à venir" else null,
        ).joinToString(" · "), style = Type.small, color = p.muted, modifier = Modifier.padding(top = 10.dp))

        if (filter.state != null) {
            Spacer(Modifier.height(10.dp))
            s.jobs.forEach { j ->
                Row(Modifier.fillMaxWidth().heightIn(min = 62.dp).clickable { onOpenCustomer(j.customerId) }.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(j.customerName, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text("${j.sport} · ${j.racket} · ${shortDate(j.createdAt)}", style = Type.small, color = p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(euro(j.price), style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
                        if (j.dueCents > 0) Text("reste ${euroCents(j.dueCents)}", style = Type.small, color = if (j.isReturned) p.debt else p.muted)
                    }
                }
                HorizontalDivider(color = p.line)
            }
            if (s.jobs.isEmpty()) Text("Aucune raquette avec ces filtres.", style = Type.small, color = p.muted)
            if (s.total > s.jobs.size) Text("Les ${s.jobs.size} plus récentes sur ${s.total}.", style = Type.small, color = p.muted, modifier = Modifier.padding(top = 8.dp))
        }

        Spacer(Modifier.height(24.dp))
        SectionTitle("Par sport")
        if (s.sports.isEmpty()) Text("Aucune raquette avec ces filtres.", style = Type.small, color = p.muted)
        val most = s.sports.maxOfOrNull { it.total } ?: 1
        s.sports.forEach { row ->
            Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row {
                    Text(row.sport, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink, modifier = Modifier.weight(1f))
                    Text("${row.total}", style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
                }
                Gauge(row.total.toFloat() / most, p.fait, p.line)
                if (row.returnedUnpaid > 0) Text("${row.returnedUnpaid} rendue${if (row.returnedUnpaid > 1) "s" else ""} non payée${if (row.returnedUnpaid > 1) "s" else ""}, ${euro(-row.due)}", style = Type.small, color = p.debt)
            }
        }

        Spacer(Modifier.height(28.dp))
        SectionTitle("Raquettes faites")
        TimeBars(s.timeline)

        if (s.week.size == 7) {
            Spacer(Modifier.height(28.dp))
            SectionTitle("Rythme de la semaine", "Poses ajoutées par jour")
            WeekBars(s.week)
        }

        Spacer(Modifier.height(28.dp))
        SectionTitle("Cordages les plus posés")
        Tabs(listOf(null to "Tous", "shop" to "Atelier", "player" to "Joueur", "hybrid" to "Hybride"), filter.string) { vm.loadStats(filter.copy(string = it)) }
        val top = s.reels.maxOfOrNull { it.volume }?.coerceAtLeast(1) ?: 1
        s.reels.forEach { r ->
            Column(Modifier.padding(vertical = 7.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row {
                    Text(r.name, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("${r.volume} · ${euro(r.revenue)}", style = Type.small, color = p.muted)
                }
                Gauge(r.volume.toFloat() / top, p.fait, p.line)
            }
        }
        if (s.reels.isEmpty()) Text("Aucun cordage posé sur cette période.", style = Type.small, color = p.muted)
    }
}

// Mêmes repères que le parcours du site ; le nom et le nombre accompagnent toujours la couleur.
@Composable
private fun StateDot(state: String) {
    val p = LocalPalette.current
    val color = when (state) { "todo" -> p.paye; "ready-unpaid", "ready-paid" -> p.fait; "returned-unpaid" -> p.rendu; else -> p.ink }
    val filled = state != "todo" && state != "ready-unpaid"
    Box(Modifier.size(16.dp).clip(CircleShape).background(if (filled) color else androidx.compose.ui.graphics.Color.Transparent).border(3.dp, color, CircleShape))
}

@Composable
private fun WeekBars(values: List<Int>) {
    val p = LocalPalette.current
    val max = values.maxOrNull()?.coerceAtLeast(1) ?: 1
    val days = listOf("Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim")
    Row(Modifier.fillMaxWidth().height(110.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.Bottom) {
        values.forEachIndexed { i, v ->
            Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.Bottom, horizontalAlignment = Alignment.CenterHorizontally) {
                if (v > 0) Text("$v", style = Type.label, color = p.muted)
                Box(Modifier.fillMaxWidth().fillMaxHeight(0.72f * v / max + 0.02f).background(if (v == max && v > 0) p.fait else p.line))
                Text(days[i], style = Type.label, color = p.muted)
            }
        }
    }
}

@Composable
private fun TimeBars(points: List<TimePoint>) {
    val p = LocalPalette.current
    if (points.isEmpty()) return
    val max = points.maxOf { it.volume }.coerceAtLeast(1)
    // Sur un mois, 31 barres : seules les dates de repère sont écrites.
    val dense = points.size > 13
    Row(Modifier.fillMaxWidth().height(110.dp), horizontalArrangement = Arrangement.spacedBy(if (dense) 2.dp else 4.dp), verticalAlignment = Alignment.Bottom) {
        points.forEachIndexed { i, point ->
            Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.Bottom, horizontalAlignment = Alignment.CenterHorizontally) {
                if (point.volume > 0 && !dense) Text("${point.volume}", style = Type.label, color = p.muted)
                Box(Modifier.fillMaxWidth().fillMaxHeight(0.8f * point.volume / max + 0.01f).background(if (i == points.lastIndex) p.fait else p.line))
            }
        }
    }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        listOf(points.first(), points[points.size / 2], points.last()).distinct().forEach { Text(it.label, style = Type.label, color = p.muted) }
    }
}

@Composable
fun SettingsScreen(vm: AppViewModel, onBack: () -> Unit, onExport: () -> Unit) {
    val p = LocalPalette.current
    val user = vm.overview?.user
    var price by remember(user?.laborPrice) { mutableStateOf(user?.laborPrice?.let { fmtMoney((it * 100).roundToInt()) } ?: "") }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 20.dp).padding(bottom = 32.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        BackRow("Plan", onBack)
        ScreenHeader(vm.session.username, "Réglages")
        ReadyMessageSettings(vm)
        Panel {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("PRIX DE LA POSE", style = Type.name, color = p.ink)
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    val value = price.replace(',', '.').toDoubleOrNull()
                    Field("Prix (€), hors cordage", price, { price = it }, Modifier.weight(1f), KeyboardType.Decimal)
                    PrimaryButton("Enregistrer", Modifier.padding(top = 6.dp), enabled = value != null && value != user?.laborPrice) { value?.let { vm.setLaborPrice(it) } }
                }
            }
        }
        LengthSettings(vm)
        Panel {
            Column {
                Text("THÈME", style = Type.name, color = p.ink)
                Tabs(listOf("system" to "Auto", "light" to "Jour", "dark" to "Nuit"), vm.theme) { vm.setThemeMode(it ?: "system") }
            }
        }
        AccountSettings(vm, onExport)
        Text("Connecté à ${vm.session.server}", style = Type.small, color = p.muted)
        SecondaryButton("Se déconnecter", Modifier.fillMaxWidth(), color = p.debt) { vm.logout() }
    }
}
