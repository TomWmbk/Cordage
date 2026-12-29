package fr.cordage.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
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
fun NewJobForm(overview: Overview, prefill: Customer?, job: Job? = null, onSubmit: (NewJob, (String) -> Unit) -> Unit) {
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
    fun known(id: Int?) = id?.takeIf { i -> strings.any { it.id == i } }
    var mainsString by remember {
        mutableStateOf(
            when {
                job != null -> if (job.stringSource == "player") PLAYER else known(job.stringId) ?: strings.firstOrNull()?.id ?: PLAYER
                start?.lastStringSource == "player" -> PLAYER
                else -> known(start?.lastStringId) ?: strings.firstOrNull()?.id ?: PLAYER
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
    val segColors = SegmentedButtonDefaults.colors(activeContainerColor = p.ink, activeContentColor = p.bg, inactiveContainerColor = p.bg, inactiveContentColor = p.ink, activeBorderColor = p.ink, inactiveBorderColor = p.line)

    Column(Modifier.verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 16.dp).padding(bottom = 24.dp)) {
        SheetTitle(if (job == null) "Nouvelle pose" else "Modifier la pose")

        Label("Client")
        if (job == null) {
            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                SegmentedButton(newClient, { newClient = true; customer = null }, SegmentedButtonDefaults.itemShape(0, 2), colors = segColors) { Text("Nouveau client") }
                SegmentedButton(!newClient, { newClient = false }, SegmentedButtonDefaults.itemShape(1, 2), colors = segColors) { Text("Client existant") }
            }
            Spacer(Modifier.height(8.dp))
        }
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

        Gap(); Label("Sport")
        Chips(SPORTS.map { it to it }, sport) { sport = it ?: sport }

        Gap(); Label("Raquette")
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

        Gap(); Label(if (hybrid) "Cordage des montants" else "Cordage")
        StringPicker(strings, mainsString, exclude = null, cutCm = if (hybrid) cuts?.mainsCm else cuts?.fullCm) { mainsString = it }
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
            StringPicker(strings, crossString, exclude = mainsString.takeIf { it != PLAYER }, cutCm = cuts?.crossesCm) { crossString = it }
            if (crossString == PLAYER) {
                Spacer(Modifier.height(6.dp))
                Field("Nom du cordage travers (facultatif)", crossPlayerName, { crossPlayerName = it })
            }
        }

        Gap(); Label(if (crosses == null) "Tension" else "Tension (montants / travers)")
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Stepper(fmt(mains), Modifier.weight(1f)) { mains = (mains + it).coerceIn(5.0, 40.0) }
            if (crosses != null) {
                Text("/", style = Type.big, color = p.muted)
                Stepper(fmt(crosses!!), Modifier.weight(1f)) { crosses = (crosses!! + it).coerceIn(5.0, 40.0) }
            }
        }
        Text(if (crosses == null) "+ tension différente aux travers" else "Même tension partout", style = Type.label, color = p.rendu,
            modifier = Modifier.padding(top = 6.dp).clickable { crosses = if (crosses == null) mains - 1 else null })

        Gap()
        if (job?.priceLocked == true) {
            Text("Prix figé : la pose est déjà payée ou rendue.", style = Type.small, color = p.muted)
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Field("Remise (€)", discount, { discount = it }, Modifier.weight(1f), KeyboardType.Decimal)
                if (job == null) Field("Déjà payé (€)", received, { received = it }, Modifier.weight(1f), KeyboardType.Decimal)
            }
        }
        if (credit > 0) {
            Row(Modifier.fillMaxWidth().clickable { applyCredit = !applyCredit }, verticalAlignment = Alignment.CenterVertically) {
                Checkbox(applyCredit, { applyCredit = it }, colors = CheckboxDefaults.colors(checkedColor = p.ink, checkmarkColor = p.bg))
                Text("Utiliser son crédit (${euroCents(minOf(credit, (total * 100).roundToInt()))})", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink)
            }
        }

        Row(Modifier.fillMaxWidth().padding(vertical = 14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Text(
                if (sameStrings) "Prix enregistré" + (if (discountValue > 0 && job?.priceLocked != true) " − remise" else "")
                else "Pose ${euro(overview.user.laborPrice)}" + (if (stringsPrice > 0) " + cordage ${euro(stringsPrice)}" else "") + (if (hybrid) " (½ + ½)" else "") +
                    (if (discountValue > 0 && job?.priceLocked != true) " − remise" else ""),
                style = Type.small, color = p.muted, modifier = Modifier.weight(1f),
            )
            Text(euro(total), style = Type.title.copy(fontSize = Type.big.fontSize), color = p.ink)
        }
        error?.let { Text(it, style = Type.label, color = p.paye, modifier = Modifier.padding(bottom = 10.dp)) }

        PrimaryButton(if (sending) "Enregistrement…" else if (job == null) "Ajouter au plan · $tension kg" else "Enregistrer", enabled = !sending) {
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun StringPicker(strings: List<StringOption>, selected: Int?, exclude: Int?, cutCm: Int?, onSelect: (Int) -> Unit) {
    var open by remember { mutableStateOf(false) }
    val current = strings.firstOrNull { it.id == selected }
    val text = when {
        selected == PLAYER -> "Bobine du joueur"
        current != null -> "${current.name} · ${euro(current.price)}"
        else -> "Choisir…"
    }
    ExposedDropdownMenuBox(open, { open = it }) {
        OutlinedTextField(text, {}, Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable), readOnly = true, singleLine = true,
            colors = fieldColors(), trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) })
        ExposedDropdownMenu(open, { open = false }) {
            strings.filter { it.id != exclude }.forEach { s ->
                val tooShort = s.longestCm != null && cutCm != null && s.longestCm < cutCm
                val left = s.longestCm?.let { " · ${metres(it)}${if (tooShort) ", trop court" else ""}" } ?: ""
                DropdownMenuItem(text = { Text("${s.name}$left · ${euro(s.price)}") }, enabled = !tooShort || s.id == selected, onClick = { onSelect(s.id); open = false })
            }
            DropdownMenuItem(text = { Text("Bobine du joueur") }, onClick = { onSelect(PLAYER); open = false })
        }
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
