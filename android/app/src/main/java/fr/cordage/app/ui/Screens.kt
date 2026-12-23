package fr.cordage.app.ui

import androidx.compose.material.icons.outlined.Add
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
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
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.ChevronLeft
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import fr.cordage.app.data.Customer
import fr.cordage.app.data.Reel
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

private val MONTHS = listOf("J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D")

fun shortDate(iso: String): String = runCatching {
    OffsetDateTime.parse(iso).format(DateTimeFormatter.ofPattern("d MMM yy", Locale.FRENCH))
}.getOrDefault(iso.take(10))

private fun daysSince(iso: String?): Long? = iso?.let {
    runCatching { ChronoUnit.DAYS.between(OffsetDateTime.parse(it).toLocalDate(), LocalDate.now()) }.getOrNull()
}

@Composable
fun PrimaryButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    val p = LocalPalette.current
    Box(modifier.fillMaxWidth().height(54.dp).background(if (enabled) p.ink else p.muted).clickable(enabled = enabled, onClick = onClick), contentAlignment = Alignment.Center) {
        Text(text, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.bg)
    }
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
        OutlinedTextField(server, { server = it }, Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 12.dp), singleLine = true, colors = fieldColors(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Next))
        Text("Identifiant", style = Type.label, color = p.ink)
        OutlinedTextField(username, { username = it }, Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 12.dp), singleLine = true, colors = fieldColors(),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next))
        Text("Mot de passe", style = Type.label, color = p.ink)
        OutlinedTextField(password, { password = it }, Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 16.dp), singleLine = true, colors = fieldColors(),
            visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done))
        error?.let { Text(it, style = Type.small, color = p.paye, modifier = Modifier.padding(bottom = 12.dp)) }
        PrimaryButton(if (loading) "Connexion…" else "Se connecter", enabled = !loading && username.isNotBlank() && password.isNotBlank(), onClick = submit)
        Text("Même compte cordeur que sur le site.", style = Type.small, color = p.muted, modifier = Modifier.padding(top = 12.dp))
    }
}

@Composable
fun ClientsScreen(vm: AppViewModel, onOpen: (Customer) -> Unit) {
    val p = LocalPalette.current
    var query by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf("all") }
    val customers = vm.overview?.customers.orEmpty()
        .filter { it.fullName.contains(query.trim(), ignoreCase = true) || (it.phone ?: "").contains(query.trim()) }
        .filter { filter == "all" || it.dueCents > 0 }
    LazyColumn(contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 96.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        item {
            ScreenHeader("${vm.overview?.customers?.size ?: 0} clients", "Clients")
            OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth(), singleLine = true, colors = fieldColors(),
                placeholder = { Text("Nom ou téléphone") }, leadingIcon = { Icon(Icons.Outlined.Search, null, tint = p.muted) })
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(vertical = 8.dp)) {
                listOf("all" to "Tous", "due" to "À encaisser").forEach { (key, label) ->
                    FilterChip(filter == key, { filter = key }, { Text(label) },
                        colors = FilterChipDefaults.filterChipColors(selectedContainerColor = p.ink, selectedLabelColor = p.bg))
                }
            }
        }
        items(customers, key = { it.id }) { c ->
            Row(
                Modifier.fillMaxWidth().background(p.surface).border(1.dp, p.line).clickable { onOpen(c) }.padding(horizontal = 12.dp, vertical = 11.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(38.dp).background(p.surface2), contentAlignment = Alignment.Center) {
                    Text(c.firstName.take(1).uppercase() + (c.lastName?.take(1)?.uppercase() ?: ""), style = Type.name, color = p.ink)
                }
                Column(Modifier.weight(1f).padding(start = 12.dp)) {
                    Text(c.fullName, style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    val last = daysSince(c.lastJobAt)?.let { if (it == 0L) "aujourd'hui" else "il y a $it j" } ?: "aucune pose"
                    Text("${c.sport} · ${c.jobCount} pose${if (c.jobCount > 1) "s" else ""} · $last", style = Type.small, color = p.muted, maxLines = 1)
                }
                if (c.dueCents > 0) Text(euroCents(c.dueCents), style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.paye)
            }
        }
        if (customers.isEmpty()) item { Text("Aucun client.", style = Type.body, color = p.muted, modifier = Modifier.padding(16.dp)) }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ClientDetailScreen(vm: AppViewModel, start: Customer, onBack: () -> Unit, onNewJob: (Customer) -> Unit, onWhatsApp: (String) -> Unit, onCall: (String) -> Unit) {
    val p = LocalPalette.current
    LaunchedEffect(start.id) { vm.openCustomer(start.id) }
    val summary = vm.overview?.customers?.firstOrNull { it.id == start.id } ?: start
    val detail = vm.customer?.takeIf { it.id == summary.id }
    var sheet by remember { mutableStateOf<String?>(null) }
    var confirmDelete by remember { mutableStateOf(false) }
    val jobs = detail?.jobs.orEmpty()
    val spent = jobs.sumOf { it.price }
    LazyColumn(contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 40.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 4.dp)) {
                IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Retour", tint = p.ink) }
                Text("Clients", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.muted)
            }
            Text(summary.fullName.uppercase(), style = Type.title, color = p.ink)
            Text(listOfNotNull(summary.sport, summary.phone).joinToString(" · "), style = Type.small, color = p.muted, modifier = Modifier.padding(bottom = 12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Tile("${jobs.size}", "Poses")
                Tile(euro(spent), "Dépensé")
                Tile(euroCents(summary.dueCents), "Reste", color = if (summary.dueCents > 0) p.paye else null)
            }
            Spacer(Modifier.height(10.dp))
            Panel {
                Column {
                    Text("Sa raquette", style = Type.label, color = p.muted)
                    val racket = listOfNotNull(summary.lastRacketBrand, summary.lastRacketModel).joinToString(" ").ifBlank { "—" }
                    Text(racket, style = Type.name, color = p.ink)
                    Text("Tension habituelle : ${summary.defaultTension ?: "—"} kg", style = Type.small, color = p.muted)
                    if (jobs.size >= 2) TensionCurve(jobs.reversed().mapNotNull { it.tension.substringBefore('/').toDoubleOrNull() })
                }
            }
            Spacer(Modifier.height(10.dp))
            PrimaryButton("Nouvelle pose identique") { onNewJob(summary) }
            if (summary.phone != null) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 8.dp)) {
                    SecondaryButton("WhatsApp", Modifier.weight(1f)) { onWhatsApp(summary.phone) }
                    SecondaryButton("Appeler", Modifier.weight(1f)) { onCall(summary.phone) }
                }
            }
            if (detail != null) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 8.dp)) {
                    SecondaryButton("Modifier", Modifier.weight(1f)) { sheet = "edit" }
                    if (detail.linked) SecondaryButton("Délier le compte", Modifier.weight(1f)) { vm.unlinkCustomer(detail.id) }
                    else SecondaryButton("Lier un compte", Modifier.weight(1f)) { sheet = "invite" }
                }
                if (detail.email != null) Text(detail.email, style = Type.small, color = p.muted, modifier = Modifier.padding(top = 6.dp))
                if (detail.linked) Text("Compte joueur lié : il voit ses poses sur le site.", style = Type.small, color = p.fait, modifier = Modifier.padding(top = 4.dp))
            }
            Spacer(Modifier.height(14.dp))
            SectionTitle("Historique")
        }
        if (detail == null) item { Text("Chargement…", style = Type.body, color = p.muted) }
        items(jobs, key = { it.id }) { j ->
            Row(Modifier.fillMaxWidth().background(p.surface).border(1.dp, p.line).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("${shortDate(j.createdAt)} · ${j.tension} kg", style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.ink)
                    Text(listOfNotNull(j.racket, j.stringName).joinToString(" · "), style = Type.small, color = p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(euro(j.price), style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
                    Text(if (j.isPaid) "payée" else "à régler", style = Type.label, color = if (j.isPaid) p.fait else p.paye)
                }
            }
        }
        if (detail != null) item {
            SecondaryButton("Supprimer le client", Modifier.fillMaxWidth().padding(top = 16.dp), color = p.paye) { confirmDelete = true }
        }
    }

    if (sheet != null && detail != null) {
        ModalBottomSheet(onDismissRequest = { sheet = null }, containerColor = p.surface, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
            if (sheet == "edit") CustomerEditSheet(vm, detail) { sheet = null } else InviteSheet(vm, detail) { sheet = null }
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
    val reels = vm.stock
    var open by remember { mutableStateOf<Int?>(null) }
    var editing by remember { mutableStateOf<Reel?>(null) }
    var creating by remember { mutableStateOf(false) }
    LazyColumn(contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 40.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        item {
            ScreenHeader("${reels?.count { it.isInStock } ?: 0} cordages en vente", "Stock") {
                IconButton(onClick = { creating = true }) { Icon(Icons.Outlined.Add, "Nouvelle référence", tint = p.ink) }
            }
        }
        if (reels == null) item { Text("Chargement…", style = Type.body, color = p.muted) }
        items(reels.orEmpty(), key = { it.id }) { ReelCard(it) { open = it.id } }
        if (reels?.isEmpty() == true) item { PrimaryButton("+ Ajouter un cordage") { creating = true } }
    }

    if (open != null || editing != null || creating) {
        ModalBottomSheet(
            onDismissRequest = { open = null; editing = null; creating = false },
            containerColor = p.surface, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        ) {
            when {
                creating -> ReferenceSheet(vm, null) { creating = false }
                editing != null -> ReferenceSheet(vm, editing) { editing = null }
                else -> ReelSheet(vm, open!!, onEdit = { editing = it; open = null }) { open = null }
            }
        }
    }
}

@Composable
private fun ReelCard(r: Reel, onClick: () -> Unit) {
    val p = LocalPalette.current
    val ratio = if (r.remaining != null && r.capacity > 0) r.remaining.toFloat() / r.capacity else null
    val low = r.remaining != null && r.remaining <= 3
    val color = if (low) p.paye else p.fait
    val sweep by animateFloatAsState((ratio ?: 0f) * 360f, tween(700), label = "ring")
    Row(
        Modifier.fillMaxWidth().background(p.surface).border(1.dp, p.line).clickable(onClick = onClick).padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(58.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxSize()) {
                val stroke = 9f
                val arc = Size(size.width - stroke, size.height - stroke)
                val topLeft = Offset(stroke / 2, stroke / 2)
                drawArc(p.line, 0f, 360f, false, topLeft, arc, style = Stroke(stroke))
                drawArc(color, -90f, sweep, false, topLeft, arc, style = Stroke(stroke, cap = StrokeCap.Round))
            }
            Text(r.remaining?.toString() ?: "—", style = Type.name, color = p.ink)
        }
        Column(Modifier.weight(1f).padding(start = 12.dp)) {
            Text(r.name, style = Type.body.copy(fontWeight = FontWeight.Bold), color = if (r.isInStock) p.ink else p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
            val left = when {
                r.remaining == null -> "Pas de bobine enregistrée"
                r.remaining == 0 -> "Bobine vide"
                else -> "${r.remaining} pose${if (r.remaining > 1) "s" else ""} restantes"
            }
            Text(left, style = Type.small, color = if (low) p.paye else p.muted)
            val weeks = if (r.remaining != null && r.jobsPerWeek > 0) r.remaining / r.jobsPerWeek else null
            val rupture = weeks?.let { "Rupture vers le ${LocalDate.now().plusDays((it * 7).toLong()).format(DateTimeFormatter.ofPattern("d MMM", Locale.FRENCH))}" }
            Text(listOfNotNull(rupture, r.costPerJob?.let { "coût ${euro(it)} / pose" }, if (!r.isInStock) "hors vente" else null).joinToString(" · ").ifBlank { "Pas encore utilisée" },
                style = Type.label, color = p.muted)
        }
        Text(euro(r.price), style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
    }
}

@Composable
fun StatsScreen(vm: AppViewModel) {
    val p = LocalPalette.current
    LaunchedEffect(Unit) { vm.loadStats() }
    val s = vm.stats
    val years = (s?.years ?: listOf(LocalDate.now().year))
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 40.dp)) {
        ScreenHeader(if (vm.statsYear == 0) "Toutes les années" else "Année ${vm.statsYear}", "Stats")
        Chips(years.map { it.toString() to it.toString() } + ("0" to "Tout"), vm.statsYear.toString()) { vm.loadStats(year = it?.toIntOrNull() ?: 0) }
        Spacer(Modifier.height(6.dp))
        Chips(listOf<Pair<String?, String>>(null to "Tous sports") + SPORTS.map { it to it }, vm.statsSport) { vm.loadStats(sport = it) }
        Spacer(Modifier.height(6.dp))
        Chips(listOf(null to "Tous cordages", "shop" to "Atelier", "player" to "Joueur", "hybrid" to "Hybride"), vm.statsString) { vm.loadStats(string = it) }
        Spacer(Modifier.height(12.dp))
        if (s == null) {
            Text("Chargement…", style = Type.body, color = p.muted)
            return@Column
        }
        Panel {
            Column {
                Text("Chiffre d'affaires encaissé", style = Type.label, color = p.muted)
                Text(euro(s.revenue), style = Type.title.copy(fontSize = Type.title.fontSize * 1.3f), color = p.ink)
                val rate = if (s.revenue > 0) (s.margin / s.revenue * 100).toInt() else 0
                Text("Marge ${euro(s.margin)} · $rate %", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.fait)
            }
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Tile("${s.volume}", "Poses faites")
            Tile(euro(s.average), "Ticket moyen")
            Tile("${s.customers}", "Clients")
        }
        Spacer(Modifier.height(6.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Tile(euro(if (s.volume > 0) s.margin / s.volume else 0.0), "Marge / pose", color = p.fait)
            Tile(euro(s.outstanding), "À encaisser", color = p.paye)
        }

        Spacer(Modifier.height(18.dp))
        SectionTitle("Par sport", "${s.total} poses enregistrées")
        if (s.sports.isEmpty()) Text("Aucune pose avec ces filtres.", style = Type.small, color = p.muted)
        s.sports.forEach { row ->
            Column(Modifier.fillMaxWidth().padding(bottom = 6.dp).background(p.surface).border(1.dp, p.line).padding(12.dp)) {
                Row {
                    Text(row.sport.uppercase(), style = Type.name, color = p.ink, modifier = Modifier.weight(1f))
                    Text("${row.total} poses", style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.ink)
                }
                Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Count(row.todo, "à corder", p.muted)
                    Count(row.ready, "prêtes", p.fait)
                    Count(row.returned, "rendues", p.rendu)
                    Count(row.returnedUnpaid, "rendues non payées", p.paye)
                }
                if (row.due > 0) Text("${euro(row.due)} à encaisser", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.paye, modifier = Modifier.padding(top = 6.dp))
            }
        }

        Spacer(Modifier.height(18.dp))
        SectionTitle(if (vm.statsYear == 0) "Poses par mois (toutes années)" else "Poses par mois")
        MonthBars(s.months.map { it.volume })

        if (s.week.size == 7) {
            Spacer(Modifier.height(18.dp))
            SectionTitle("Rythme de la semaine", "Poses ajoutées par jour")
            WeekBars(s.week)
        }

        Spacer(Modifier.height(18.dp))
        SectionTitle("Cordages les plus posés")
        val top = s.reels.maxOfOrNull { it.volume }?.coerceAtLeast(1) ?: 1
        s.reels.forEach { r ->
            Column(Modifier.padding(vertical = 5.dp)) {
                Row {
                    Text(r.name, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("${r.volume} · ${euro(r.revenue)}", style = Type.small, color = p.muted)
                }
                Box(Modifier.fillMaxWidth().height(6.dp).background(p.surface2)) {
                    Box(Modifier.fillMaxWidth(r.volume.toFloat() / top).fillMaxHeight().background(p.fait))
                }
            }
        }
        if (s.reels.isEmpty()) Text("Aucun cordage posé sur cette période.", style = Type.small, color = p.muted)
    }
}

@Composable
private fun androidx.compose.foundation.layout.RowScope.Count(value: Int, label: String, color: androidx.compose.ui.graphics.Color) {
    val p = LocalPalette.current
    Column(Modifier.weight(1f)) {
        Text("$value", style = Type.big, color = if (value > 0) color else p.line)
        Text(label, style = Type.label, color = p.muted, maxLines = 2)
    }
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
private fun MonthBars(values: List<Int>) {
    val p = LocalPalette.current
    val max = values.maxOrNull()?.coerceAtLeast(1) ?: 1
    val current = LocalDate.now().monthValue - 1
    Row(Modifier.fillMaxWidth().height(130.dp), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.Bottom) {
        values.take(12).forEachIndexed { i, v ->
            Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.Bottom, horizontalAlignment = Alignment.CenterHorizontally) {
                if (v > 0) Text("$v", style = Type.label, color = p.muted)
                Box(Modifier.fillMaxWidth().fillMaxHeight(0.78f * v / max + 0.01f).background(if (i == current) p.fait else p.line))
                Text(MONTHS[i], style = Type.label, color = p.muted, textAlign = TextAlign.Center)
            }
        }
    }
}

@Composable
fun SettingsScreen(vm: AppViewModel, onExport: () -> Unit) {
    val p = LocalPalette.current
    val user = vm.overview?.user
    var price by remember(user?.laborPrice) { mutableStateOf(user?.laborPrice ?: 12.0) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 40.dp)) {
        ScreenHeader(vm.session.username, "Réglages")
        Panel {
            Column {
                Text("Prix de la pose", style = Type.label, color = p.muted)
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
                    Stepper(euro(price).replace("€", "").trim(), Modifier.weight(1f), unit = "€") { price = (price + it * 2).coerceIn(0.0, 100.0) }
                    Box(Modifier.width(110.dp).height(52.dp).background(if (price != user?.laborPrice) p.ink else p.line)
                        .clickable(enabled = price != user?.laborPrice) { vm.setLaborPrice(price) }, contentAlignment = Alignment.Center) {
                        Text("Enregistrer", style = Type.small.copy(fontWeight = FontWeight.ExtraBold), color = if (price != user?.laborPrice) p.bg else p.muted)
                    }
                }
                Text("Le cordage s'ajoute au prix de la pose.", style = Type.small, color = p.muted, modifier = Modifier.padding(top = 6.dp))
            }
        }
        Spacer(Modifier.height(10.dp))
        Panel {
            Column {
                Text("Thème", style = Type.label, color = p.muted)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
                    listOf("system" to "Auto", "light" to "Jour", "dark" to "Nuit").forEach { (key, label) ->
                        FilterChip(vm.theme == key, { vm.setThemeMode(key) }, { Text(label) },
                            colors = FilterChipDefaults.filterChipColors(selectedContainerColor = p.ink, selectedLabelColor = p.bg))
                    }
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        AccountSettings(vm, onExport)
        Spacer(Modifier.height(10.dp))
        Text("Connecté à ${vm.session.server}", style = Type.small, color = p.muted)
        Spacer(Modifier.height(10.dp))
        SecondaryButton("Se déconnecter", Modifier.fillMaxWidth(), color = p.paye) { vm.logout() }
    }
}
