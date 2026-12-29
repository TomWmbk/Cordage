package fr.cordage.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Remove
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import fr.cordage.app.data.Customer
import fr.cordage.app.data.Job
import fr.cordage.app.data.NewJob
import fr.cordage.app.data.Overview
import fr.cordage.app.data.StringOption
import kotlin.math.roundToInt

val SPORTS = listOf("Tennis", "Badminton", "Squash")

private fun fmt(v: Double) = if (v % 1.0 == 0.0) v.toInt().toString() else v.toString()

private fun parseTension(t: String?, sport: String): Pair<Double, Double?> {
    val parts = t?.split("/")?.mapNotNull { it.replace(',', '.').toDoubleOrNull() }.orEmpty()
    val fallback = if (sport == "Tennis") 23.0 else if (sport == "Squash") 12.0 else 11.0
    return (parts.getOrNull(0) ?: fallback) to parts.getOrNull(1)
}

private const val PLAYER = -1

// Création (job == null) ou modification d'une pose existante.
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NewJobForm(overview: Overview, prefill: Customer?, job: Job? = null, onClose: () -> Unit = {}, onSubmit: (NewJob, (String) -> Unit) -> Unit) {
    val p = LocalPalette.current
    val start = prefill ?: job?.let { j -> overview.customers.firstOrNull { it.id == j.customerId } }
    var newClient by remember { mutableStateOf(start == null) }
    var name by remember { mutableStateOf("") }
    var customer by remember { mutableStateOf(start) }
    var search by remember { mutableStateOf(start?.fullName ?: "") }
    var sport by remember { mutableStateOf(job?.sport ?: start?.sport ?: "Tennis") }
    var brand by remember { mutableStateOf(job?.racketBrand ?: start?.lastRacketBrand ?: "") }
    var model by remember { mutableStateOf(job?.racketModel ?: start?.lastRacketModel ?: "") }
    // Une pose modifiée garde son cordage même s'il n'est plus en stock.
    val strings = overview.strings + listOfNotNull(job?.stringId, job?.crossStringId)
        .filter { id -> overview.strings.none { it.id == id } }
        .map { StringOption(it, "Cordage hors stock", 0.0) }
    // Cordage proposé d'office : un du même sport avec assez de longueur, sinon un cordage tous sports.
    fun suggested(forSport: String): Int = strings
        .filter { (it.sport == forSport || it.sport == null) && (it.longestCm == null || it.longestCm >= (overview.lengths[forSport]?.fullCm ?: 0)) }
        .minByOrNull { if (it.sport == forSport) 0 else 1 }?.id ?: PLAYER
    fun known(id: Int?) = id?.takeIf { i -> strings.any { it.id == i } }
    var mainsString by remember {
        mutableStateOf(
            when {
                job != null -> if (job.stringSource == "player") PLAYER else known(job.stringId) ?: suggested(sport)
                start?.lastStringSource == "player" -> PLAYER
                else -> known(start?.lastStringId) ?: suggested(sport)
            }
        )
    }
    var mainsPlayerName by remember { mutableStateOf(job?.playerStringName ?: start?.lastPlayerStringName.takeIf { start?.lastStringSource == "player" } ?: "") }
    var hybrid by remember { mutableStateOf(job?.hybrid ?: (start?.lastCrossStringSource != null)) }
    var crossString by remember {
        mutableStateOf(
            when {
                job?.crossStringSource == "player" -> PLAYER
                job?.crossStringSource == "shop" -> known(job?.crossStringId)
                start?.lastCrossStringSource == "player" -> PLAYER
                else -> known(start?.lastCrossStringId)
            }
        )
    }
    var crossPlayerName by remember { mutableStateOf(job?.crossPlayerStringName ?: "") }
    val (t1, t2) = parseTension(job?.tension ?: start?.lastTension ?: start?.defaultTension, sport)
    var mains by remember { mutableDoubleStateOf(t1) }
    var crosses by remember { mutableStateOf(t2) }
    var discount by remember { mutableStateOf(job?.discount?.takeIf { it > 0 }?.let { fmt(it) } ?: "") }
    var received by remember { mutableStateOf("") }
    var applyCredit by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var sending by remember { mutableStateOf(false) }

    fun pick(c: Customer) {
        customer = c; search = c.fullName; sport = c.sport
        brand = c.lastRacketBrand ?: brand; model = c.lastRacketModel ?: model
        val (a, b) = parseTension(c.lastTension ?: c.defaultTension, c.sport); mains = a; crosses = b
        mainsString = if (c.lastStringSource == "player") PLAYER else known(c.lastStringId) ?: mainsString
        hybrid = c.lastCrossStringSource != null
        crossString = if (c.lastCrossStringSource == "player") PLAYER else known(c.lastCrossStringId)
        applyCredit = false
    }

    val cuts = overview.lengths[sport]
    val mainsOption = strings.firstOrNull { it.id == mainsString }
    val crossOption = strings.firstOrNull { it.id == crossString }
    val stringsPrice = if (hybrid) ((mainsOption?.price ?: 0.0) + (crossOption?.price ?: 0.0)) / 2 else mainsOption?.price ?: 0.0
    val standard = overview.user.laborPrice + stringsPrice
    val sameStrings = job != null && (if (job.stringSource == "player") mainsString == PLAYER else mainsString == job.stringId) &&
        (if (job.hybrid) hybrid && (if (job.crossStringSource == "player") crossString == PLAYER else crossString == job.crossStringId) else !hybrid)
    val quote = if (sameStrings) job!!.price + job.discount else standard
    val discountValue = discount.replace(',', '.').toDoubleOrNull() ?: 0.0
    val total = if (job?.priceLocked == true) job.price else maxOf(0.0, ((quote - discountValue) * 100).roundToInt() / 100.0)
    val credit = customer?.takeIf { job == null && !newClient }?.balanceCents?.coerceAtLeast(0) ?: 0
    val tension = if (crosses == null) fmt(mains) else "${fmt(mains)}/${fmt(crosses!!)}"
    var extras by remember { mutableStateOf(discount.isNotEmpty()) }

    Column(Modifier.fillMaxSize().imePadding()) {
    Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp).padding(top = 8.dp, bottom = 20.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Text((if (job == null) "Nouvelle pose" else "Modifier la pose").uppercase(), style = Type.title.copy(fontSize = 32.sp), color = p.ink)
            IconButton(onClick = onClose) { Icon(Icons.Outlined.Close, "Fermer", tint = p.ink) }
        }

        if (job == null) Tabs(listOf("new" to "Nouveau client", "known" to "Client existant"), if (newClient) "new" else "known") {
            newClient = it == "new"
            if (newClient) customer = null
        } else Label("Client")
        Spacer(Modifier.height(8.dp))
        if (newClient) {
            OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), placeholder = { Text("Prénom et nom") }, singleLine = true, colors = fieldColors(),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words))
        } else {
            var open by remember { mutableStateOf(false) }
            val matches = overview.customers.filter { it.fullName.contains(search.trim(), ignoreCase = true) }.take(8)
            ExposedDropdownMenuBox(open, { open = it }) {
                OutlinedTextField(search, { search = it; open = true; customer = null }, Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryEditable),
                    placeholder = { Text("Chercher un client") }, singleLine = true, colors = fieldColors(),
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) })
                ExposedDropdownMenu(open && matches.isNotEmpty(), { open = false }) {
                    matches.forEach { c ->
                        DropdownMenuItem(text = { Text("${c.fullName} · ${c.sport}") }, onClick = { pick(c); open = false })
                    }
                }
            }
            if (customer != null && job == null) Text("Prérempli avec sa dernière pose.", style = Type.label, color = p.fait, modifier = Modifier.padding(top = 6.dp))
        }

        Gap(); Label("Raquette")
        Tabs(SPORTS.map { it to it }, sport) {
            if (it == null || it == sport) return@Tabs
            sport = it
            // Changer de sport change la tension et le cordage habituels, sauf pour une pose qu'on modifie.
            if (job == null) {
                mains = parseTension(null, it).first; crosses = null
                hybrid = false; crossString = null
                if (mainsString != PLAYER) mainsString = suggested(it)
            }
        }

        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            var openBrand by remember { mutableStateOf(false) }
            val brandMatches = overview.brands.filter { it.contains(brand.trim(), ignoreCase = true) }.take(8)
            ExposedDropdownMenuBox(openBrand, { openBrand = it }, Modifier.weight(1f)) {
                OutlinedTextField(brand, { brand = it; openBrand = true }, Modifier.menuAnchor(MenuAnchorType.PrimaryEditable), placeholder = { Text("Marque") },
                    singleLine = true, colors = fieldColors(), keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words))
                ExposedDropdownMenu(openBrand && brandMatches.isNotEmpty(), { openBrand = false }) {
                    brandMatches.forEach { b -> DropdownMenuItem(text = { Text(b) }, onClick = { brand = b; openBrand = false }) }
                }
            }
            OutlinedTextField(model, { model = it }, Modifier.weight(1.2f), placeholder = { Text("Modèle") }, singleLine = true, colors = fieldColors())
        }

        Gap(); Label(if (crosses == null) "Tension" else "Tension, montants puis travers")
        TensionStepper(fmt(mains)) { mains = (mains + it).coerceIn(5.0, 40.0) }
        if (crosses != null) {
            Spacer(Modifier.height(8.dp))
            TensionStepper(fmt(crosses!!)) { crosses = (crosses!! + it).coerceIn(5.0, 40.0) }
        }
        LinkText(if (crosses == null) "Tension différente en travers" else "Même tension partout") { crosses = if (crosses == null) mains - 1 else null }

        Spacer(Modifier.height(6.dp)); Label(if (hybrid) "Cordage des montants" else "Cordage")
        StringPicker(strings, sport, mainsString, exclude = null, cutCm = if (hybrid) cuts?.mainsCm else cuts?.fullCm) { mainsString = it }
        if (mainsString == PLAYER) {
            Spacer(Modifier.height(6.dp))
            Field("Nom du cordage (facultatif)", mainsPlayerName, { mainsPlayerName = it })
        }
        Row(Modifier.fillMaxWidth().padding(top = 6.dp).clickable { hybrid = !hybrid; if (hybrid && crosses == null) crosses = mains - 1 },
            verticalAlignment = Alignment.CenterVertically) {
            Checkbox(hybrid, { hybrid = it; if (it && crosses == null) crosses = mains - 1 }, colors = CheckboxDefaults.colors(checkedColor = p.ink, checkmarkColor = p.bg))
            Text("Hybride : un autre cordage pour les travers", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink)
        }
        if (hybrid) {
            Label("Cordage des travers")
            StringPicker(strings, sport, crossString, exclude = mainsString.takeIf { it != PLAYER }, cutCm = cuts?.crossesCm) { crossString = it }
            if (crossString == PLAYER) {
                Spacer(Modifier.height(6.dp))
                Field("Nom du cordage travers (facultatif)", crossPlayerName, { crossPlayerName = it })
            }
        }

    }

    // Le total et le bouton restent visibles pendant toute la saisie.
    Column(Modifier.fillMaxWidth().background(p.surface).padding(horizontal = 20.dp, vertical = 14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (extras && job?.priceLocked != true) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Field("Remise (€)", discount, { discount = it }, Modifier.weight(1f), KeyboardType.Decimal)
            if (job == null) Field("Déjà payé (€)", received, { received = it }, Modifier.weight(1f), KeyboardType.Decimal)
        }
        if (credit > 0) {
            Row(Modifier.fillMaxWidth().clickable { applyCredit = !applyCredit }, verticalAlignment = Alignment.CenterVertically) {
                Checkbox(applyCredit, { applyCredit = it }, colors = CheckboxDefaults.colors(checkedColor = p.ink, checkmarkColor = p.bg))
                Text("Utiliser son crédit (${euroCents(minOf(credit, (total * 100).roundToInt()))})", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink)
            }
        }
        error?.let { Text(it, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.debt) }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(18.dp)) {
        Column {
            Text(euro(total), style = Type.title.copy(fontSize = 38.sp), color = p.ink)
            if (job?.priceLocked == true) Text("Prix figé", style = Type.small, color = p.muted)
            else if (!extras) LinkText(if (job == null) "Remise, acompte" else "Remise", p.muted) { extras = true }
        }
        PrimaryButton(if (sending) "Enregistrement…" else if (job == null) "Ajouter au plan" else "Enregistrer", Modifier.weight(1f), enabled = !sending) {
            val parts = name.trim().split(Regex("\\s+"))
            val first = if (newClient) parts.firstOrNull().orEmpty() else customer?.firstName.orEmpty()
            error = when {
                first.isBlank() -> if (newClient) "Indiquez le prénom du client." else "Choisissez un client dans la liste."
                brand.isBlank() -> "Indiquez la marque de la raquette."
                hybrid && crossString == null -> "Choisissez le cordage des travers."
                else -> null
            }
            if (error != null) return@PrimaryButton
            sending = true
            onSubmit(
                NewJob(
                    customerId = if (newClient) null else customer?.id,
                    firstName = first,
                    lastName = if (newClient) parts.drop(1).joinToString(" ").ifBlank { null } else customer?.lastName,
                    sport = sport,
                    racketBrand = brand.trim(),
                    racketModel = model.trim().ifBlank { null },
                    tension = tension,
                    stringSource = if (mainsString == PLAYER) "player" else "shop",
                    stringId = mainsString.takeIf { it != PLAYER },
                    playerStringName = mainsPlayerName.trim().ifBlank { null }.takeIf { mainsString == PLAYER },
                    hybrid = hybrid,
                    crossStringSource = if (!hybrid) null else if (crossString == PLAYER) "player" else "shop",
                    crossStringId = crossString?.takeIf { hybrid && it != PLAYER },
                    crossPlayerStringName = crossPlayerName.trim().ifBlank { null }.takeIf { hybrid && crossString == PLAYER },
                    discount = discountValue.takeIf { it > 0 && job?.priceLocked != true },
                    received = received.replace(',', '.').ifBlank { null }.takeIf { job == null },
                    applyCredit = applyCredit && credit > 0,
                ),
            ) { error = it; sending = false }
        }
        }
    }
    }
}

// Les cordages du sport d'abord ; trois suffisent le plus souvent, le reste s'ouvre à la demande.
@Composable
private fun StringPicker(strings: List<StringOption>, sport: String, selected: Int?, exclude: Int?, cutCm: Int?, onSelect: (Int) -> Unit) {
    val p = LocalPalette.current
    var all by remember { mutableStateOf(false) }
    fun tooShort(s: StringOption) = s.longestCm != null && cutCm != null && s.longestCm < cutCm
    val initial = remember(sport, exclude) { selected }
    val sorted = strings.filter { it.id != exclude }.sortedWith(compareBy({ it.id != initial }, { tooShort(it) }, { it.sport != sport }, { it.sport != null }, { it.name }))
    val shown = if (all) sorted else sorted.filterIndexed { i, s -> i < 3 || s.id == selected }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        shown.forEach { s ->
            val short = tooShort(s)
            StringRow(s.name, s.longestCm?.let { if (short) "${metres(it)}, trop court" else "${metres(it)} restants" }, euro(s.price), s.id == selected, !short || s.id == selected) { onSelect(s.id) }
        }
        StringRow("Cordage du joueur", null, euro(0.0), selected == PLAYER, true) { onSelect(PLAYER) }
        if (!all && sorted.size > shown.size) LinkText("Voir ${sorted.size - shown.size} autre${if (sorted.size - shown.size > 1) "s" else ""} cordage${if (sorted.size - shown.size > 1) "s" else ""}", p.ink) { all = true }
    }
}

@Composable
private fun StringRow(name: String, detail: String?, price: String, on: Boolean, enabled: Boolean, onClick: () -> Unit) {
    val p = LocalPalette.current
    Row(
        Modifier.fillMaxWidth().heightIn(min = 60.dp).clip(ButtonShape).background(if (on) p.surface else p.bg)
            .border(if (on) 2.dp else 1.dp, if (on) p.ink else p.line, ButtonShape)
            .selectable(on, enabled, Role.RadioButton, onClick).padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(name, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = if (enabled) p.ink else p.muted)
            if (detail != null) Text(detail, style = Type.small, color = p.muted)
        }
        Text(price, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = if (enabled) p.ink else p.muted)
    }
}

@Composable
private fun TensionStepper(value: String, onStep: (Double) -> Unit) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth().height(80.dp).clip(PanelShape).background(p.panel), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.width(84.dp).fillMaxHeight().clickable(role = Role.Button) { onStep(-0.5) }, contentAlignment = Alignment.Center) { Icon(Icons.Outlined.Remove, "Baisser de 0,5 kg", tint = p.onPanel, modifier = Modifier.size(30.dp)) }
        Row(Modifier.weight(1f), horizontalArrangement = Arrangement.Center) {
            Text(value.replace('.', ','), style = Type.title.copy(fontSize = 58.sp, lineHeight = 60.sp), color = p.onPanel, modifier = Modifier.alignByBaseline())
            Text(" kg", style = Type.big, color = p.panelMuted, modifier = Modifier.alignByBaseline())
        }
        Box(Modifier.width(84.dp).fillMaxHeight().clickable(role = Role.Button) { onStep(0.5) }, contentAlignment = Alignment.Center) { Icon(Icons.Outlined.Add, "Monter de 0,5 kg", tint = p.onPanel, modifier = Modifier.size(30.dp)) }
    }
}

@Composable
private fun Label(text: String) {
    Text(text, style = Type.small.copy(fontWeight = FontWeight.ExtraBold), color = LocalPalette.current.ink, modifier = Modifier.padding(bottom = 6.dp))
}

@Composable
private fun Gap() = Spacer(Modifier.height(14.dp))

@Composable
fun Stepper(value: String, modifier: Modifier = Modifier, unit: String = "kg", onStep: (Double) -> Unit) {
    val p = LocalPalette.current
    Row(modifier.height(52.dp).background(p.bg).border(1.dp, p.line), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.width(48.dp).height(52.dp).clickable { onStep(-0.5) }, contentAlignment = Alignment.Center) { Text("−", style = Type.big, color = p.ink) }
        Text("$value $unit", style = Type.big, color = p.ink, modifier = Modifier.weight(1f), textAlign = TextAlign.Center)
        Box(Modifier.width(48.dp).height(52.dp).clickable { onStep(0.5) }, contentAlignment = Alignment.Center) { Text("+", style = Type.big, color = p.ink) }
    }
}
