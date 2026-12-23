package fr.cordage.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import fr.cordage.app.data.CustomerDetail
import fr.cordage.app.data.CustomerInput
import fr.cordage.app.data.Reel
import fr.cordage.app.data.ReelInput
import fr.cordage.app.data.ReferenceInput

private val STRING_TYPES = listOf("Monofilament", "Multifilament", "Boyau", "Hybride", "Synthétique")

@Composable
private fun SheetColumn(content: @Composable () -> Unit) {
    Column(Modifier.verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 16.dp).padding(bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        content()
    }
}

@Composable
private fun ErrorText(error: String?) {
    error?.let { Text(it, style = Type.label, color = LocalPalette.current.paye) }
}

@Composable
private fun CheckLine(text: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    val p = LocalPalette.current
    Row(verticalAlignment = Alignment.CenterVertically) {
        Checkbox(checked, onChange, colors = CheckboxDefaults.colors(checkedColor = p.ink, checkmarkColor = p.bg))
        Text(text, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink)
    }
}

private fun decimal(value: String) = value.replace(',', '.').trim()

@Composable
fun CustomerEditSheet(vm: AppViewModel, detail: CustomerDetail, onDone: () -> Unit) {
    var firstName by remember { mutableStateOf(detail.firstName) }
    var lastName by remember { mutableStateOf(detail.lastName ?: "") }
    var phone by remember { mutableStateOf(detail.phone ?: "") }
    var email by remember { mutableStateOf(detail.email ?: "") }
    var sport by remember { mutableStateOf(detail.sport) }
    var error by remember { mutableStateOf<String?>(null) }
    SheetColumn {
        SheetTitle("Modifier le client")
        Field("Prénom", firstName, { firstName = it }, capitalize = true)
        Field("Nom", lastName, { lastName = it }, capitalize = true)
        Field("Téléphone", phone, { phone = it }, keyboard = KeyboardType.Phone)
        Field("E-mail", email, { email = it }, keyboard = KeyboardType.Email)
        Chips(SPORTS.map { it to it }, sport) { sport = it ?: sport }
        ErrorText(error)
        PrimaryButton("Enregistrer") {
            vm.updateCustomer(detail.id, CustomerInput(firstName.trim(), lastName.trim().ifBlank { null }, phone.trim().ifBlank { null }, email.trim().ifBlank { null }, sport), onDone) { error = it }
        }
    }
}

@Composable
fun InviteSheet(vm: AppViewModel, detail: CustomerDetail, onDone: () -> Unit) {
    val p = LocalPalette.current
    var reference by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    SheetColumn {
        SheetTitle("Lier un compte joueur")
        Text("Demande à ${detail.firstName} sa référence joueur (visible dans son espace sur le site), par exemple lea#1234. Ses poses apparaîtront dans son compte.",
            style = Type.small, color = p.muted)
        Field("Référence joueur", reference, { reference = it })
        ErrorText(error)
        PrimaryButton("Envoyer l'invitation") { vm.inviteCustomer(detail.id, reference.trim(), onDone) { error = it } }
    }
}

@Composable
fun ReferenceSheet(vm: AppViewModel, reel: Reel?, onDone: () -> Unit) {
    var brand by remember { mutableStateOf(reel?.brand ?: "") }
    var model by remember { mutableStateOf(reel?.model ?: "") }
    var gauge by remember { mutableStateOf(reel?.gauge ?: "") }
    var type by remember { mutableStateOf(reel?.type) }
    var price by remember { mutableStateOf(reel?.price?.let { fmtMoney((it * 100).toInt()) } ?: "") }
    var reelCost by remember { mutableStateOf(reel?.reelCost?.let { fmtMoney((it * 100).toInt()) } ?: "") }
    var jobsPerReel by remember { mutableStateOf(reel?.jobsPerReel?.toString() ?: "") }
    var inStock by remember { mutableStateOf(reel?.isInStock ?: true) }
    var alert by remember { mutableStateOf(reel?.lowStockEmail ?: false) }
    var error by remember { mutableStateOf<String?>(null) }
    SheetColumn {
        SheetTitle(if (reel == null) "Nouvelle référence" else "Modifier la référence")
        Field("Marque", brand, { brand = it }, capitalize = true)
        Field("Modèle", model, { model = it })
        Field("Jauge (ex. 1.25)", gauge, { gauge = it }, keyboard = KeyboardType.Decimal)
        Chips(listOf<Pair<String?, String>>(null to "Type ?") + STRING_TYPES.map { it to it }, type) { type = it }
        Field("Prix de vente au client (€)", price, { price = it }, keyboard = KeyboardType.Decimal)
        if (reel == null || reel.reels.isEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Field("Coût bobine (€)", reelCost, { reelCost = it }, Modifier.weight(1f), KeyboardType.Decimal)
                Field("Poses / bobine", jobsPerReel, { jobsPerReel = it }, Modifier.weight(1f), KeyboardType.Number)
            }
        }
        CheckLine("En vente", inStock) { inStock = it }
        CheckLine("Me prévenir par e-mail quand le stock est bas", alert) { alert = it }
        ErrorText(error)
        PrimaryButton("Enregistrer") {
            val value = decimal(price).toDoubleOrNull()
            if (brand.isBlank() || model.isBlank() || value == null) { error = "Marque, modèle et prix sont obligatoires."; return@PrimaryButton }
            vm.saveReference(reel?.id, ReferenceInput(
                brand = brand.trim(), model = model.trim(), gauge = gauge.trim().ifBlank { null }, type = type, price = value,
                reelCost = decimal(reelCost).toDoubleOrNull(), jobsPerReel = jobsPerReel.trim().toIntOrNull(),
                isInStock = inStock, lowStockEmail = alert,
            ), onDone) { error = it }
        }
    }
}

@Composable
fun ReelSheet(vm: AppViewModel, id: Int, onEdit: (Reel) -> Unit, onDone: () -> Unit) {
    val p = LocalPalette.current
    val reel = vm.stock?.firstOrNull { it.id == id } ?: return
    var adding by remember { mutableStateOf(false) }
    var purchase by remember { mutableStateOf("") }
    var capacity by remember { mutableStateOf(reel.jobsPerReel?.toString() ?: "") }
    var remaining by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var confirmDelete by remember { mutableStateOf(false) }
    SheetColumn {
        SheetTitle(reel.name)
        Text(
            listOfNotNull(reel.type, "vente ${euro(reel.price)}", reel.costPerJob?.let { "coût ${euro(it)} / pose" }, if (reel.isInStock) null else "hors vente").joinToString(" · "),
            style = Type.small, color = p.muted,
        )
        SectionTitle("Bobines", "${reel.remaining ?: 0} poses restantes")
        reel.reels.forEach { r ->
            Row(Modifier.fillMaxWidth().background(p.surface).border(1.dp, p.line).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("${r.remaining} / ${r.capacity} poses", style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.ink)
                    Text("Achetée ${shortDate(r.createdAt)} · ${euroCents(r.purchaseCents)}", style = Type.small, color = p.muted)
                }
                if (r.remaining == r.capacity) {
                    Text("Retirer", style = Type.label, color = p.paye, modifier = Modifier.padding(8.dp).then(Modifier.clickableNoRipple { vm.cancelReel(reel.id, r.id) }))
                }
            }
        }
        if (reel.reels.isEmpty()) Text("Aucune bobine enregistrée : le stock n'est pas suivi.", style = Type.small, color = p.muted)
        if (adding) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Field("Prix d'achat (€)", purchase, { purchase = it }, Modifier.weight(1f), KeyboardType.Decimal)
                Field("Poses", capacity, { capacity = it }, Modifier.weight(1f), KeyboardType.Number)
            }
            if (reel.reels.isEmpty()) Field("Poses restantes (si déjà entamée)", remaining, { remaining = it }, keyboard = KeyboardType.Number)
            ErrorText(error)
            PrimaryButton("Ajouter la bobine") {
                val cap = capacity.trim().toIntOrNull()
                if (cap == null || decimal(purchase).isEmpty()) { error = "Indique le prix d'achat et le nombre de poses."; return@PrimaryButton }
                vm.addReel(reel.id, ReelInput(decimal(purchase), cap, remaining.trim().toIntOrNull()), { adding = false; purchase = ""; remaining = "" }) { error = it }
            }
        } else {
            PrimaryButton("+ Nouvelle bobine") { adding = true }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SecondaryButton("Modifier", Modifier.weight(1f)) { onEdit(reel) }
            SecondaryButton("Supprimer", Modifier.weight(1f), color = p.paye) { confirmDelete = true }
        }
    }
    if (confirmDelete) {
        Confirm("Supprimer ${reel.name} ?", "Impossible si des poses l'utilisent encore : retire-la plutôt de la vente.", "Supprimer",
            onConfirm = { confirmDelete = false; vm.deleteReference(reel.id, onDone) }, onDismiss = { confirmDelete = false })
    }
}

@Composable
fun RequestsScreen(vm: AppViewModel, onBack: () -> Unit) {
    val p = LocalPalette.current
    LaunchedEffect(Unit) { vm.loadRequests() }
    val r = vm.requests
    var linking by remember { mutableStateOf<Int?>(null) }
    Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 40.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        BackRow("Plan", onBack)
        ScreenHeader("${r?.count ?: 0} en attente", "Demandes")
        if (r == null) { Text("Chargement…", style = Type.body, color = p.muted); return@Column }

        SectionTitle("Demandes de cordage")
        if (r.stringing.isEmpty()) Text("Aucune demande de cordage.", style = Type.small, color = p.muted)
        r.stringing.forEach { s ->
            Panel {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(s.customerName.uppercase(), style = Type.name, color = p.ink)
                    Text("${s.sport} · ${s.racket} · ${s.tension} kg", style = Type.small, color = p.muted)
                    Text("${s.stringName} · ${euro(s.estimate)}", style = Type.small, color = p.muted)
                    s.message?.let { Text("« $it »", style = Type.small, color = p.ink) }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
                        PrimaryButton("Accepter", Modifier.weight(1f)) { vm.answerStringing(s.id, true) }
                        SecondaryButton("Refuser", Modifier.weight(1f), color = p.paye) { vm.answerStringing(s.id, false) }
                    }
                }
            }
        }

        Spacer(Modifier.height(6.dp))
        SectionTitle("Comptes à lier")
        if (r.links.isEmpty()) Text("Aucune demande de liaison.", style = Type.small, color = p.muted)
        r.links.forEach { l ->
            Panel {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(l.name.uppercase(), style = Type.name, color = p.ink)
                    Text(listOfNotNull(l.reference, l.email, l.phone).joinToString(" · "), style = Type.small, color = p.muted)
                    if (linking == l.id) {
                        LinkChoice(vm, l.id, l.name) { linking = null }
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
                            PrimaryButton("Accepter", Modifier.weight(1f)) { linking = l.id }
                            SecondaryButton("Refuser", Modifier.weight(1f), color = p.paye) { vm.answerLink(l.id, false, null, null) }
                        }
                    }
                }
            }
        }

        if (r.invites.isNotEmpty()) {
            Spacer(Modifier.height(6.dp))
            SectionTitle("Invitations envoyées")
            r.invites.forEach { i ->
                Row(Modifier.fillMaxWidth().background(p.surface).border(1.dp, p.line).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(listOfNotNull(i.customerName, i.reference).joinToString(" · "), style = Type.small, color = p.ink, modifier = Modifier.weight(1f))
                    Text("Annuler", style = Type.label, color = p.paye, modifier = Modifier.clickableNoRipple { vm.cancelInvite(i.id) })
                }
            }
        }
    }
}

@Composable
private fun LinkChoice(vm: AppViewModel, requestId: Int, name: String, onDone: () -> Unit) {
    val p = LocalPalette.current
    val candidates = vm.overview?.customers.orEmpty().filter { c -> name.split(" ").any { it.isNotBlank() && c.fullName.contains(it, ignoreCase = true) } }.take(5)
    var sport by remember { mutableStateOf("Tennis") }
    Column(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 6.dp)) {
        Text("Rattacher à une fiche existante ?", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink)
        candidates.forEach { c -> SecondaryButton(c.fullName, Modifier.fillMaxWidth()) { vm.answerLink(requestId, true, c.id, c.sport); onDone() } }
        Text("Ou créer une nouvelle fiche :", style = Type.small, color = p.muted)
        Chips(SPORTS.map { it to it }, sport) { sport = it ?: sport }
        PrimaryButton("Nouvelle fiche $sport") { vm.answerLink(requestId, true, null, sport); onDone() }
    }
}

@Composable
fun BackRow(label: String, onBack: () -> Unit) {
    val p = LocalPalette.current
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 4.dp)) {
        androidx.compose.material3.IconButton(onClick = onBack) {
            androidx.compose.material3.Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Retour", tint = p.ink)
        }
        Text(label, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.muted)
    }
}

@Composable
fun AccountSettings(vm: AppViewModel, onExport: () -> Unit) {
    val p = LocalPalette.current
    val user = vm.overview?.user
    var username by remember(user?.username) { mutableStateOf(user?.username ?: vm.session.username) }
    var email by remember(user?.email) { mutableStateOf(user?.email ?: "") }
    var profileError by remember { mutableStateOf<String?>(null) }
    var current by remember { mutableStateOf("") }
    var next by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var passwordError by remember { mutableStateOf<String?>(null) }
    var brand by remember { mutableStateOf("") }
    var brandError by remember { mutableStateOf<String?>(null) }

    Panel {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Profil", style = Type.label, color = p.muted)
            Field("Nom d'utilisateur", username, { username = it })
            Field("E-mail", email, { email = it }, keyboard = KeyboardType.Email)
            ErrorText(profileError)
            SecondaryButton("Enregistrer le profil", Modifier.fillMaxWidth()) { vm.updateProfile(username.trim(), email.trim(), { profileError = null }) { profileError = it } }
            user?.reference?.let { Text("Référence cordeur : $it", style = Type.small, color = p.muted) }
        }
    }
    Spacer(Modifier.height(10.dp))
    Panel {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Mot de passe", style = Type.label, color = p.muted)
            Field("Actuel", current, { current = it }, password = true)
            Field("Nouveau", next, { next = it }, password = true)
            Field("Confirmer", confirm, { confirm = it }, password = true)
            ErrorText(passwordError)
            SecondaryButton("Changer le mot de passe", Modifier.fillMaxWidth()) {
                vm.changePassword(current, next, confirm, { current = ""; next = ""; confirm = ""; passwordError = null }) { passwordError = it }
            }
        }
    }
    Spacer(Modifier.height(10.dp))
    Panel {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Marques de raquettes", style = Type.label, color = p.muted)
            Text(vm.overview?.brands.orEmpty().joinToString(" · "), style = Type.small, color = p.ink)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Field("Ajouter une marque", brand, { brand = it }, Modifier.weight(1f), capitalize = true)
                SecondaryButton("Ajouter", Modifier.padding(top = 6.dp)) { vm.addBrand(brand.trim(), { brand = ""; brandError = null }) { brandError = it } }
            }
            ErrorText(brandError)
        }
    }
    Spacer(Modifier.height(10.dp))
    SecondaryButton("Exporter mes poses (CSV)", Modifier.fillMaxWidth(), onClick = onExport)
}
