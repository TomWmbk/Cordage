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
import androidx.compose.foundation.layout.width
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import kotlin.math.roundToInt
import fr.cordage.app.data.Customer
import fr.cordage.app.data.Reel
import fr.cordage.app.data.StatsFilter
import fr.cordage.app.data.Stats
import fr.cordage.app.data.StockReel
import fr.cordage.app.data.StringCustomer
import fr.cordage.app.data.UsageRow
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
    val overview = vm.overview
    val all = overview?.customers.orEmpty()
    fun balance(c: Customer) = overview?.balanceOf(c) ?: 0
    val customers = all
        .filter { it.fullName.contains(query.trim(), ignoreCase = true) || (it.phone ?: "").contains(query.trim()) }
        .filter { filter == "all" || balance(it) < 0 }
    LazyColumn(contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 28.dp)) {
        item {
            ScreenHeader(null, "Clients")
            OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth(), singleLine = true, colors = fieldColors(), shape = ButtonShape,
                placeholder = { Text("Nom ou téléphone") }, leadingIcon = { Icon(Icons.Outlined.Search, null, tint = p.muted) })
            Tabs(listOf("all" to "Tous ${all.size}", "due" to "À encaisser ${all.count { balance(it) < 0 }}"), filter) { filter = it }
            // Le même total que sur le plan de travail et dans les stats.
            val owed = -(overview?.dueCents ?: 0)
            if (owed < 0) Row(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("À encaisser au total", style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.muted, modifier = Modifier.weight(1f))
                Text(euroCents(owed), style = Type.big, color = p.debt)
            }
        }
        items(customers, key = { it.id }) { c ->
            Row(Modifier.fillMaxWidth().heightIn(min = 68.dp).clickable { onOpen(c) }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(c.fullName, style = Type.body.copy(fontSize = 16.sp, fontWeight = FontWeight.ExtraBold), color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    val last = daysSince(c.lastJobAt)?.let { if (it == 0L) "aujourd'hui" else "il y a $it j" } ?: "aucune pose"
                    Text("${c.sport} · ${c.jobCount} pose${if (c.jobCount > 1) "s" else ""} · $last", style = Type.small, color = p.muted, maxLines = 1)
                }
                val balance = balance(c)
                if (balance != 0) Text(signedCents(balance), style = Type.big, color = if (balance < 0) p.debt else p.fait)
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
    val balance = vm.overview?.balanceOf(summary) ?: summary.balanceCents
    val detail = vm.customer?.takeIf { it.id == summary.id }
    val dues = vm.overview?.jobs.orEmpty().associate { it.id to it.dueCents }
    val unpaid = vm.overview?.jobs.orEmpty().filter { it.customerId == summary.id && it.dueCents > 0 }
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
                        Text(signedCents(balance), style = Type.title.copy(fontSize = 48.sp, lineHeight = 48.sp), color = if (balance < 0) p.panelDebt else if (balance > 0) p.panelAccent else p.onPanel)
                        Text(if (balance > 0) "Crédit" else if (balance < 0) "À encaisser" else "Solde", style = Type.small, color = p.panelMuted)
                    }
                }
                if (unpaid.isNotEmpty()) {
                    val due = euroCents(unpaid.sumOf { it.dueCents })
                    AccentButton("Encaisser $due", enabled = unpaid.none { it.id in vm.busy }) { vm.collect(unpaid, "$due encaissés pour ${summary.fullName}") }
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
                Row(Modifier.fillMaxWidth().heightIn(min = 64.dp).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    Pastille(j.progress)
                    Column(Modifier.weight(1f)) {
                        Text("${shortDate(j.createdAt)} · ${j.tension.replace('.', ',')} kg", style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
                        Text(listOfNotNull(j.racket, j.stringName).joinToString(" · "), style = Type.small, color = p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(j.progress.label, style = Type.small.copy(fontWeight = FontWeight.Bold), color = if (j.isPaid) p.muted else p.debt)
                    }
                    val due = dues[j.id] ?: 0
                    Text(if (due > 0) euroCents(-due) else euro(j.price), style = Type.body.copy(fontSize = 16.sp, fontWeight = FontWeight.ExtraBold), color = if (due > 0) p.debt else p.ink)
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
    val urgent = reels?.firstOrNull { it.isInStock && it.low }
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
    Column(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f)) {
                Text(r.name, style = Type.body.copy(fontSize = 16.sp, fontWeight = FontWeight.ExtraBold), color = if (r.isInStock) p.ink else p.muted)
                Text(listOfNotNull(r.sport ?: "Tous sports", if (r.remaining != null) r.poses() else null, euro(r.price), if (r.isInStock) null else "hors vente").joinToString(" · "), style = Type.small, color = p.muted)
            }
            if (r.remainingCm != null) Metres(r.remainingCm, 36.sp, if (r.low) p.debt else p.ink, p.muted) else Text("Non suivi", style = Type.small, color = p.muted)
        }
        if (r.remainingCm != null) Gauge(r.ratio(), if (r.low) p.debt else p.fait, p.line)
        Spacer(Modifier.height(6.dp))
        HorizontalDivider(color = p.line)
    }
}

// Même encadré que sur le site : période, sport, chiffres puis parcours des raquettes.
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StatsScreen(vm: AppViewModel, onOpenCustomer: (Int) -> Unit) {
    val p = LocalPalette.current
    // Chaque ouverture repart sur « Tout ».
    LaunchedEffect(Unit) { vm.loadStats(StatsFilter()) }
    val s = vm.stats
    val filter = vm.statsFilter
    var opened by remember { mutableStateOf<StrungString?>(null) }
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
                        Figure(euro(if (s.due > 0) -s.due else 0.0), "À encaisser", if (s.due > 0) p.panelDebt else null)
                    }
                    val total = vm.overview?.dueCents ?: 0
                    if ((s.due * 100).roundToInt() != total) Text("Avec ces filtres. Tout compris, il reste ${euroCents(-total)} à encaisser.", style = Type.small, color = p.panelMuted)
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
            if (s.unpaid > 0) "${s.unpaid} non payée${if (s.unpaid > 1) "s" else ""}" else null,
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
                        if (j.dueCents > 0) Text(euroCents(-j.dueCents), style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.debt)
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
                if (row.unpaid > 0) Text("${row.unpaid} non payée${if (row.unpaid > 1) "s" else ""}, ${euro(-row.due)}", style = Type.small, color = p.debt)
            }
        }

        Spacer(Modifier.height(28.dp))
        var money by remember { mutableStateOf(false) }
        SectionTitle("Évolution")
        Tabs(listOf("volume" to "Raquettes faites", "revenue" to "Encaissé (€)"), if (money) "revenue" else "volume") { money = it == "revenue" }
        TimeBars(s.timeline.map { it.label to if (money) it.revenue.roundToInt() else it.volume })

        if (s.week.size == 7) {
            Spacer(Modifier.height(28.dp))
            SectionTitle("Rythme de la semaine", "Poses ajoutées par jour")
            WeekBars(s.week)
        }

        Spacer(Modifier.height(28.dp))
        ReelUsage(s, { opened = it }) { Tabs(PERIODS + s.years.map { it.toString() to it.toString() }, filter.period) { vm.loadStats(filter.copy(period = it ?: "all")) } }

        Spacer(Modifier.height(28.dp))
        SectionTitle("Tous les cordages", if (s.usage != null) "Touchez un cordage pour voir ses joueurs." else null)
        Tabs(listOf(null to "Tous", "shop" to "Atelier", "player" to "Joueur", "hybrid" to "Hybride"), filter.string) { vm.loadStats(filter.copy(string = it)) }
        PostedStrings(s) { opened = it }
    }
    opened?.let { string ->
        ModalBottomSheet(onDismissRequest = { opened = null }, containerColor = p.bg, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
            StringPlayers(string) { id -> opened = null; onOpenCustomer(id) }
        }
    }
}

private val reelFormat = java.text.NumberFormat.getNumberInstance(Locale.FRANCE).apply { maximumFractionDigits = 1 }
private fun reelCount(reels: Double): String = reelFormat.format(if (reels > 0 && reels < .05) .1 else reels)
private fun wholeMetres(cm: Int) = (cm / 100.0).roundToInt()

// Les plus posés d'abord, le reste derrière « Voir plus ».
private const val TOP_STRINGS = 5

// Un cordage ou une bobine des stats, avec les joueurs qui l'ont eu.
data class StrungString(val name: String, val period: String, val customers: List<StringCustomer>)

// Rien à ouvrir pour un cordage jamais posé, ni avec un site qui n'envoie pas encore les joueurs.
private fun Modifier.opens(string: StrungString, onOpen: (StrungString) -> Unit): Modifier =
    if (string.customers.isEmpty()) this else clickable(onClickLabel = "Voir les joueurs", role = Role.Button) { onOpen(string) }

@Composable
fun StringPlayers(string: StrungString, onOpenCustomer: (Int) -> Unit) {
    val p = LocalPalette.current
    val volume = string.customers.sumOf { it.volume }
    Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp).padding(bottom = 32.dp)) {
        SectionTitle(string.name, "${string.customers.size} joueur${if (string.customers.size > 1) "s" else ""} · $volume raquette${if (volume > 1) "s" else ""} · ${string.period}")
        string.customers.forEach { c ->
            Row(Modifier.fillMaxWidth().heightIn(min = 62.dp).clickable(role = Role.Button) { onOpenCustomer(c.id) }.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f).padding(end = 12.dp)) {
                    Text(c.name, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("Dernière le ${shortDate(c.lastAt)}", style = Type.small, color = p.muted)
                }
                Text("${c.volume} raquette${if (c.volume > 1) "s" else ""}", style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
            }
            HorizontalDivider(color = p.line)
        }
    }
}

@Composable
fun PostedStrings(s: Stats, onOpen: (StrungString) -> Unit) {
    val p = LocalPalette.current
    var all by remember { mutableStateOf(false) }
    val most = s.reels.maxOfOrNull { it.volume }?.coerceAtLeast(1) ?: 1
    (if (all) s.reels else s.reels.take(TOP_STRINGS)).forEach { r ->
        Column(Modifier.opens(StrungString(r.name, "avec ces filtres", r.customers), onOpen).padding(vertical = 7.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(r.name, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink, modifier = Modifier.weight(1f))
                Text("${r.volume} faite${if (r.volume > 1) "s" else ""}", style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
            }
            Gauge(r.volume.toFloat() / most, p.fait, p.line)
            Text(when {
                r.volume == 0 && r.revenue == 0.0 -> "Pas posé sur cette période"
                r.unknown > 0 -> "Encaissé ${euro(r.revenue)} · coût du cordage non renseigné"
                else -> "Encaissé ${euro(r.revenue)} · cordage ${euro(r.cost)} · bénéfice ${euro(r.revenue - r.cost)}"
            }, style = Type.small, color = p.muted)
        }
    }
    if (s.reels.isEmpty()) Text("Aucun cordage avec ces filtres.", style = Type.small, color = p.muted)
    if (s.reels.size > TOP_STRINGS) SecondaryButton(if (all) "Voir moins" else "Voir plus (${s.reels.size - TOP_STRINGS})", Modifier.fillMaxWidth().padding(top = 8.dp)) { all = !all }
    // Les sites d'avant la 0.5 coupent la liste à six cordages.
    if (s.usage == null && s.reels.size == 6) Text("Votre site n'envoie pour l'instant que les 6 cordages les plus posés. Les autres apparaîtront ici dès sa mise à jour.", style = Type.small, color = p.muted, modifier = Modifier.padding(top = 10.dp))
}

// Bobines consommées sur la période : chiffres, tableau par cordage ou dans le temps, puis toutes les bobines.
@Composable
fun ReelUsage(s: Stats, onOpen: (StrungString) -> Unit, periods: @Composable () -> Unit) {
    val p = LocalPalette.current
    val usage = s.usage
    if (usage == null) {
        SectionTitle("Bobines consommées")
        Text("Votre site n'est pas encore à jour : le graphique et le tableau des bobines apparaîtront ici dès sa mise à jour.", style = Type.body, color = p.muted, modifier = Modifier.padding(top = 6.dp))
        return
    }
    var table by remember { mutableStateOf<String?>("string") }
    SectionTitle("Bobines consommées")
    periods()
    Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        listOf(Triple(reelCount(usage.reels), if (usage.reels >= 2) "Bobines" else "Bobine", 48.sp), Triple("${wholeMetres(usage.cm)} m", "Cordage utilisé", 28.sp), Triple("${usage.poses}", if (usage.poses > 1) "Raquettes" else "Raquette", 28.sp)).forEach { (value, label, size) ->
            Column(Modifier.weight(1f)) {
                Text(value, style = Type.title.copy(fontSize = size, lineHeight = size), color = p.ink, maxLines = 1)
                Text(label, style = Type.small, color = p.muted, maxLines = 1)
            }
        }
    }
    if (usage.poses == 0) {
        Text("Aucun cordage de l'atelier consommé sur cette période.", style = Type.small, color = p.muted, modifier = Modifier.padding(top = 10.dp))
    } else {
        if (usage.estimatedCm > 0) Text("Dont ${wholeMetres(usage.estimatedCm)} m estimés : la longueur de ces raquettes n'a pas été enregistrée, on prend celle réglée pour leur sport.", style = Type.small, color = p.muted, modifier = Modifier.padding(top = 10.dp))
        val (unit, byTime) = when (usage.unit) { "day" -> "Jour" to "Par jour"; "year" -> "Année" to "Par année"; else -> "Mois" to "Par mois" }
        Tabs(listOf("string" to "Par cordage", "time" to byTime), table, Modifier.padding(top = 10.dp)) { table = it }
        Text(if (table == "string") "Mètres par cordage" else "Mètres ${byTime.lowercase()}", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.muted, modifier = Modifier.padding(top = 10.dp, bottom = 6.dp))
        if (table == "string") StringBars(usage.rows.filter { it.cm > 0 }, onOpen) else TimeBars(usage.timeline.map { it.label to wholeMetres(it.cm) })
        Spacer(Modifier.height(14.dp))
        UsageLine(if (table == "string") "Cordage" else unit, "Raq.", "Mètres", "Bobines", header = true)
        if (table == "string") usage.rows.forEach { UsageLine(it.name, "${it.poses}", metresValue(it.cm), reelCount(it.reels), modifier = Modifier.opens(StrungString(it.name, "avec ces filtres", it.customers), onOpen)) }
        // Du plus récent au plus ancien ; un jour sans pose n'apprend rien.
        else usage.timeline.reversed().filter { usage.unit != "day" || it.poses > 0 }.forEach { UsageLine(it.label, "${it.poses}", metresValue(it.cm), reelCount(it.reels)) }
        UsageLine("Total", "${usage.poses}", metresValue(usage.cm), reelCount(usage.reels), total = true)
        if (table == "string" && usage.rows.sumOf { it.poses } > usage.poses) Text("Une raquette hybride apparaît dans ses deux cordages, mais compte une seule fois dans le total.", style = Type.small, color = p.muted, modifier = Modifier.padding(top = 4.dp))
    }

    Spacer(Modifier.height(28.dp))
    SectionTitle("Toutes les bobines", "Leur état aujourd'hui, quels que soient les filtres. Touchez une bobine pour voir ses joueurs.")
    if (s.allReels.isEmpty()) Text("Enregistrez une bobine dans le stock pour la suivre ici.", style = Type.small, color = p.muted)
    s.allReels.forEach { AnyReel(it, onOpen) }
}

// Une barre par cordage, à l'échelle du plus consommé.
@Composable
private fun StringBars(rows: List<UsageRow>, onOpen: (StrungString) -> Unit) {
    val p = LocalPalette.current
    val most = rows.maxOf { it.cm }
    rows.forEach { row ->
        Column(Modifier.fillMaxWidth().opens(StrungString(row.name, "avec ces filtres", row.customers), onOpen).padding(vertical = 6.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(row.name, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink, modifier = Modifier.weight(1f))
                Text(metres(row.cm), style = Type.small.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
            }
            Box(Modifier.fillMaxWidth(row.cm.toFloat() / most).height(14.dp).clip(RoundedCornerShape(topEnd = 4.dp, bottomEnd = 4.dp)).background(p.fait))
        }
    }
}

@Composable
private fun UsageLine(name: String, poses: String, metres: String, reels: String, header: Boolean = false, total: Boolean = false, modifier: Modifier = Modifier) {
    val p = LocalPalette.current
    val style = if (header) Type.label else Type.small.copy(fontWeight = if (total) FontWeight.ExtraBold else FontWeight.SemiBold)
    val color = if (header) p.muted else p.ink
    Row(modifier.fillMaxWidth().heightIn(min = if (header) 32.dp else 44.dp).padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(name, style = style, color = color, modifier = Modifier.weight(1f).padding(end = 8.dp))
        Text(poses, style = style, color = color, textAlign = TextAlign.End, maxLines = 1, modifier = Modifier.width(40.dp))
        Text(metres, style = style, color = color, textAlign = TextAlign.End, maxLines = 1, modifier = Modifier.width(68.dp))
        Text(reels, style = style.copy(fontWeight = if (header) FontWeight.Bold else FontWeight.ExtraBold), color = color, textAlign = TextAlign.End, maxLines = 1, modifier = Modifier.width(62.dp))
    }
    if (!total) HorizontalDivider(color = p.line)
}

@Composable
private fun AnyReel(r: StockReel, onOpen: (StrungString) -> Unit) {
    val p = LocalPalette.current
    Column(Modifier.opens(StrungString(r.name, "sur cette bobine", r.customers), onOpen).padding(vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(r.name, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink, modifier = Modifier.weight(1f))
            Text(when (r.status) { "open" -> "En cours"; "new" -> "Neuve"; else -> "Terminée" }, style = Type.small.copy(fontWeight = FontWeight.Bold), color = if (r.status == "open") p.fait else p.muted)
        }
        Gauge(r.remainingCm.toFloat() / r.lengthCm.coerceAtLeast(1), if (r.status == "finished") p.muted else p.fait, p.line)
        Text("Reste ${metres(r.remainingCm)} sur ${metres(r.lengthCm)} · ${r.poses} raquette${if (r.poses > 1) "s" else ""}\nAchetée le ${shortDate(r.createdAt)} · ${euroCents(r.purchaseCents)}", style = Type.small, color = p.muted)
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
private fun TimeBars(points: List<Pair<String, Int>>) {
    val p = LocalPalette.current
    if (points.isEmpty()) return
    val max = points.maxOf { it.second }.coerceAtLeast(1)
    // Sur un mois, 31 barres : seules les dates de repère sont écrites.
    val dense = points.size > 13
    Row(Modifier.fillMaxWidth().height(110.dp), horizontalArrangement = Arrangement.spacedBy(if (dense) 2.dp else 4.dp), verticalAlignment = Alignment.Bottom) {
        points.forEachIndexed { i, (_, value) ->
            Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.Bottom, horizontalAlignment = Alignment.CenterHorizontally) {
                if (value > 0 && !dense) Text("$value", style = Type.label, color = p.muted, maxLines = 1, softWrap = false)
                Box(Modifier.fillMaxWidth().fillMaxHeight(0.8f * value / max + 0.01f).background(if (i == points.lastIndex) p.fait else p.line))
            }
        }
    }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        listOf(points.first(), points[points.size / 2], points.last()).distinct().forEach { Text(it.first, style = Type.label, color = p.muted) }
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
        StockAlertSettings(vm)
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
