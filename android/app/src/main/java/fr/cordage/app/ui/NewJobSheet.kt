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
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import androidx.compose.ui.unit.dp
import fr.cordage.app.data.Customer
import fr.cordage.app.data.NewJob
import fr.cordage.app.data.Overview

private val SPORTS = listOf("Tennis", "Badminton", "Squash")

private fun fmt(v: Double) = if (v % 1.0 == 0.0) v.toInt().toString() else v.toString()

private fun parseTension(t: String?): Pair<Double, Double?> {
    val parts = t?.split("/")?.mapNotNull { it.replace(',', '.').toDoubleOrNull() }.orEmpty()
    return (parts.getOrNull(0) ?: 24.0) to parts.getOrNull(1)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NewJobForm(overview: Overview, prefill: Customer?, onSubmit: (NewJob, (String) -> Unit) -> Unit) {
    val p = LocalPalette.current
    var newClient by remember { mutableStateOf(prefill == null) }
    var name by remember { mutableStateOf("") }
    var customer by remember { mutableStateOf(prefill) }
    var search by remember { mutableStateOf(prefill?.fullName ?: "") }
    var sport by remember { mutableStateOf(prefill?.sport ?: "Tennis") }
    var brand by remember { mutableStateOf(prefill?.lastRacketBrand ?: "") }
    var model by remember { mutableStateOf(prefill?.lastRacketModel ?: "") }
    val initialString = prefill?.lastStringId?.takeIf { id -> overview.strings.any { it.id == id } }
    var stringId by remember { mutableStateOf(if (prefill?.lastStringSource == "player") null else initialString ?: overview.strings.firstOrNull()?.id) }
    val (t1, t2) = parseTension(prefill?.defaultTension)
    var mains by remember { mutableDoubleStateOf(t1) }
    var crosses by remember { mutableStateOf(t2) }
    var discount by remember { mutableStateOf("") }
    var received by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var sending by remember { mutableStateOf(false) }

    fun pick(c: Customer) {
        customer = c; search = c.fullName; sport = c.sport
        brand = c.lastRacketBrand ?: brand; model = c.lastRacketModel ?: model
        val (a, b) = parseTension(c.defaultTension); mains = a; crosses = b
        stringId = if (c.lastStringSource == "player") null else c.lastStringId?.takeIf { id -> overview.strings.any { it.id == id } } ?: stringId
    }

    val string = overview.strings.firstOrNull { it.id == stringId }
    val discountValue = discount.replace(',', '.').toDoubleOrNull() ?: 0.0
    val total = maxOf(0.0, overview.user.laborPrice + (string?.price ?: 0.0) - discountValue)
    val tension = if (crosses == null) fmt(mains) else "${fmt(mains)}/${fmt(crosses!!)}"
    val fieldColors = OutlinedTextFieldDefaults.colors(focusedBorderColor = p.rendu, unfocusedBorderColor = p.line, focusedContainerColor = p.bg, unfocusedContainerColor = p.bg)

    Column(Modifier.verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 16.dp).padding(bottom = 24.dp)) {
        Text("NOUVELLE POSE", style = Type.title.copy(fontSize = Type.big.fontSize), color = p.ink, modifier = Modifier.padding(bottom = 14.dp))

        Label("Client")
        val segColors = SegmentedButtonDefaults.colors(activeContainerColor = p.ink, activeContentColor = p.bg, inactiveContainerColor = p.bg, inactiveContentColor = p.ink, activeBorderColor = p.ink, inactiveBorderColor = p.line)
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
            SegmentedButton(newClient, { newClient = true; customer = null }, SegmentedButtonDefaults.itemShape(0, 2), colors = segColors) { Text("Nouveau client") }
            SegmentedButton(!newClient, { newClient = false }, SegmentedButtonDefaults.itemShape(1, 2), colors = segColors) { Text("Client existant") }
        }
        Spacer(Modifier.height(8.dp))
        if (newClient) {
            OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), placeholder = { Text("Prénom et nom") }, singleLine = true, colors = fieldColors,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words))
        } else {
            var open by remember { mutableStateOf(false) }
            val matches = overview.customers.filter { it.fullName.contains(search.trim(), ignoreCase = true) }.take(8)
            ExposedDropdownMenuBox(open, { open = it }) {
                OutlinedTextField(search, { search = it; open = true; customer = null }, Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryEditable),
                    placeholder = { Text("Chercher un client") }, singleLine = true, colors = fieldColors,
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) })
                ExposedDropdownMenu(open && matches.isNotEmpty(), { open = false }) {
                    matches.forEach { c ->
                        DropdownMenuItem(text = { Text("${c.fullName} · ${c.sport}") }, onClick = { pick(c); open = false })
                    }
                }
            }
            if (customer != null) Text("Prérempli avec sa dernière pose.", style = Type.label, color = p.fait, modifier = Modifier.padding(top = 6.dp))
        }

        Gap(); Label("Sport")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SPORTS.forEach { s ->
                FilterChip(sport == s, { sport = s }, { Text(s) }, colors = FilterChipDefaults.filterChipColors(selectedContainerColor = p.ink, selectedLabelColor = p.bg))
            }
        }

        Gap(); Label("Raquette")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(brand, { brand = it }, Modifier.weight(1f), placeholder = { Text("Marque") }, singleLine = true, colors = fieldColors,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words))
            OutlinedTextField(model, { model = it }, Modifier.weight(1.3f), placeholder = { Text("Modèle") }, singleLine = true, colors = fieldColors)
        }

        Gap(); Label("Cordage")
        var openString by remember { mutableStateOf(false) }
        ExposedDropdownMenuBox(openString, { openString = it }) {
            val text = string?.let { "${it.name} · ${euro(it.price)}" } ?: "Bobine du joueur"
            OutlinedTextField(text, {}, Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable), readOnly = true, singleLine = true,
                colors = fieldColors, trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(openString) })
            ExposedDropdownMenu(openString, { openString = false }) {
                overview.strings.forEach { s ->
                    val left = s.remaining?.let { " · $it poses" } ?: ""
                    DropdownMenuItem(text = { Text("${s.name}$left · ${euro(s.price)}") }, onClick = { stringId = s.id; openString = false })
                }
                DropdownMenuItem(text = { Text("Bobine du joueur") }, onClick = { stringId = null; openString = false })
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
        Spacer(Modifier.height(8.dp))
        FilterChip(crosses != null, { crosses = if (crosses == null) mains - 1 else null }, { Text("Hybride") },
            colors = FilterChipDefaults.filterChipColors(selectedContainerColor = p.ink, selectedLabelColor = p.bg))

        Gap()
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Column(Modifier.weight(1f)) {
                Label("Remise (€)")
                OutlinedTextField(discount, { discount = it }, singleLine = true, placeholder = { Text("0") }, colors = fieldColors,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
            }
            Column(Modifier.weight(1f)) {
                Label("Déjà payé (€)")
                OutlinedTextField(received, { received = it }, singleLine = true, placeholder = { Text("0") }, colors = fieldColors,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
            }
        }

        Row(Modifier.fillMaxWidth().padding(vertical = 14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Pose ${euro(overview.user.laborPrice)}${if (string != null) " + cordage" else ""}${if (discountValue > 0) " − remise" else ""}", style = Type.small, color = p.muted)
            Text(euro(total), style = Type.title.copy(fontSize = Type.big.fontSize), color = p.ink)
        }
        error?.let { Text(it, style = Type.label, color = p.paye, modifier = Modifier.padding(bottom = 10.dp)) }

        Box(
            Modifier.fillMaxWidth().height(54.dp).background(if (sending) p.muted else p.ink).clickable(enabled = !sending) {
                val parts = name.trim().split(Regex("\\s+"))
                val first = if (newClient) parts.firstOrNull().orEmpty() else customer?.firstName.orEmpty()
                error = when {
                    first.isBlank() -> if (newClient) "Indique le prénom du client." else "Choisis un client dans la liste."
                    brand.isBlank() -> "Indique la marque de la raquette."
                    else -> null
                }
                if (error != null) return@clickable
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
                        stringSource = if (string != null) "shop" else "player",
                        stringId = string?.id,
                        discount = discountValue.takeIf { it > 0 },
                        received = received.replace(',', '.').ifBlank { null },
                    ),
                ) { error = it; sending = false }
            },
            contentAlignment = Alignment.Center,
        ) {
            Text(if (sending) "Ajout…" else "Ajouter au plan · $tension kg", style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = p.bg)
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
        Text("$value $unit", style = Type.big, color = p.ink, modifier = Modifier.weight(1f), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        Box(Modifier.width(48.dp).height(52.dp).clickable { onStep(0.5) }, contentAlignment = Alignment.Center) { Text("+", style = Type.big, color = p.ink) }
    }
}
