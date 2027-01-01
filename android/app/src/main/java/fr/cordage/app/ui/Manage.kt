package fr.cordage.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.material3.OutlinedTextField
import androidx.compose.ui.unit.dp
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import fr.cordage.app.data.CustomerDetail
import fr.cordage.app.data.CustomerInput
import fr.cordage.app.data.Reel
import fr.cordage.app.data.ReelInput
import fr.cordage.app.data.ReelPurchase
import fr.cordage.app.data.ReferenceInput
import kotlin.math.roundToInt

private val STRING_TYPES = listOf("Monofilament", "Multifilament", "Boyau", "Hybride", "Synthétique")

@Composable
private fun SheetColumn(content: @Composable () -> Unit) {
    Column(Modifier.verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 16.dp).padding(bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        content()
    }
}

@Composable
private fun ErrorText(error: String?) {
    error?.let { Text(it, style = Type.small, color = LocalPalette.current.debt) }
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
        Tabs(SPORTS.map { it to it }, sport) { sport = it ?: sport }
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
        Text("Demandez à ${detail.firstName} sa référence joueur (visible dans son espace sur le site), par exemple lea#1234. Ses poses apparaîtront dans son compte.",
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
    var price by remember { mutableStateOf(reel?.price?.let { fmtMoney((it * 100).roundToInt()) } ?: "") }
    var sport by remember { mutableStateOf(reel?.sport) }
    var purchase by remember { mutableStateOf("") }
    var length by remember { mutableStateOf("") }
    // Reprend la longueur saisie tant qu'on ne la change pas.
    var remaining by remember { mutableStateOf<String?>(null) }
    var inStock by remember { mutableStateOf(reel?.isInStock ?: true) }
    var alert by remember { mutableStateOf(reel?.lowStockEmail ?: false) }
    var error by remember { mutableStateOf<String?>(null) }
    SheetColumn {
        SheetTitle(if (reel == null) "Nouvelle référence" else "Modifier la référence")
        Field("Marque", brand, { brand = it }, capitalize = true)
        Field("Modèle", model, { model = it })
        Field("Jauge (ex. 1.25)", gauge, { gauge = it }, keyboard = KeyboardType.Decimal)
        Tabs(listOf<Pair<String?, String>>(null to "Tous sports") + SPORTS.map { it to it }, sport) { sport = it }
        Tabs(listOf<Pair<String?, String>>(null to "Type ?") + STRING_TYPES.map { it to it }, type) { type = it }
        Field("Prix de vente au client (€)", price, { price = it }, keyboard = KeyboardType.Decimal)
        if (reel == null) {
            Text("Première bobine (facultatif)", style = Type.small.copy(fontWeight = FontWeight.Bold), color = LocalPalette.current.ink)
            ReelFields(purchase, { purchase = it }, length, { length = it }, remaining ?: length, { remaining = it })
        }
        CheckLine("En vente", inStock) { inStock = it }
        CheckLine("Me prévenir par e-mail quand le stock est bas", alert) { alert = it }
        ErrorText(error)
        PrimaryButton("Enregistrer") {
            val value = decimal(price).toDoubleOrNull()
            if (brand.isBlank() || model.isBlank() || value == null) { error = "Marque, modèle et prix sont obligatoires."; return@PrimaryButton }
            vm.saveReference(reel?.id, ReferenceInput(
                brand = brand.trim(), model = model.trim(), sport = sport, gauge = gauge.trim().ifBlank { null }, type = type, price = value,
                isInStock = inStock, lowStockEmail = alert,
                purchasePrice = decimal(purchase).ifBlank { null }, length = decimal(length).ifBlank { null }, remainingLength = decimal(remaining ?: length).ifBlank { null },
            ), onDone) { error = it }
        }
    }
}

@Composable
private fun ReelFields(
    purchase: String, onPurchase: (String) -> Unit,
    length: String, onLength: (String) -> Unit,
    remaining: String, onRemaining: (String) -> Unit,
) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Field("Prix d'achat (€)", purchase, onPurchase, Modifier.weight(1f), KeyboardType.Decimal)
        Field("Longueur (m)", length, onLength, Modifier.weight(1f), KeyboardType.Decimal)
    }
    Field("Longueur restante (m)", remaining, onRemaining, keyboard = KeyboardType.Decimal)
}

@Composable
fun ReelSheet(vm: AppViewModel, id: Int, startAdding: Boolean, onEdit: (Reel) -> Unit, onDone: () -> Unit) {
    val p = LocalPalette.current
    val reel = vm.stock?.firstOrNull { it.id == id } ?: return
    // Formulaire ouvert : 0 pour une nouvelle bobine, sinon l'id de la bobine à corriger.
    var form by remember { mutableStateOf(if (startAdding) 0 else null) }
    val last = reel.reels.firstOrNull()
    var purchase by remember { mutableStateOf(last?.let { fmtMoney(it.purchaseCents) } ?: "") }
    var length by remember { mutableStateOf(last?.let { metresValue(it.lengthCm) } ?: "200") }
    // Reprend la longueur saisie tant qu'on ne la change pas.
    var remaining by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var confirmDelete by remember { mutableStateOf(false) }
    var refused by remember { mutableStateOf<String?>(null) }

    fun openForm(source: ReelPurchase?, correcting: Boolean) {
        purchase = source?.let { fmtMoney(it.purchaseCents) } ?: ""
        length = source?.let { metresValue(it.lengthCm) } ?: "200"
        remaining = if (correcting) metresValue(source!!.remainingCm) else null
        error = null
        form = if (correcting) source!!.id else 0
    }

    SheetColumn {
        SheetTitle(reel.name)
        Text(
            listOfNotNull(reel.sport ?: "tous sports", reel.type, "vente ${euro(reel.price)}", reel.costPerJob?.let { "coût ${euro(it)} / pose" }, if (reel.isInStock) null else "hors vente").joinToString(" · "),
            style = Type.small, color = p.muted,
        )
        // Retirer la dernière bobine retire aussi le cordage de la vente.
        if (!reel.isInStock) {
            Text("Ce cordage n'est plus proposé dans une nouvelle pose.", style = Type.small, color = p.muted)
            SecondaryButton("Remettre en vente", Modifier.fillMaxWidth()) { vm.resell(reel) }
        }
        SectionTitle("Bobines", if (reel.remainingCm == null) "Stock non suivi" else "${metres(reel.remainingCm)} · ${reel.remaining ?: 0} poses de ${metres(reel.poseCm)}")
        reel.reels.forEach { r ->
            Row(Modifier.fillMaxWidth().background(p.surface).border(1.dp, p.line).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("${metres(r.remainingCm)} sur ${metres(r.lengthCm)}", style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.ink)
                    Text("Achetée ${shortDate(r.createdAt)} · ${euroCents(r.purchaseCents)}", style = Type.small, color = p.muted)
                }
                LinkText("Corriger") { openForm(r, true) }
                if (r.remainingCm == r.lengthCm) {
                    Spacer(Modifier.width(16.dp)); LinkText("Retirer", p.debt) { vm.cancelReel(reel.id, r.id) }
                }
            }
        }
        if (reel.reels.isEmpty()) Text("Aucune bobine enregistrée : le stock n'est pas suivi.", style = Type.small, color = p.muted)
        val editing = form
        if (editing != null) {
            ReelFields(purchase, { purchase = it }, length, { length = it }, remaining ?: length, { remaining = it })
            ErrorText(error)
            PrimaryButton(if (editing == 0) "Ajouter la bobine" else "Enregistrer la correction") {
                if (decimal(purchase).isEmpty() || decimal(length).isEmpty() || (editing != 0 && decimal(remaining ?: length).isEmpty())) { error = "Indiquez le prix d'achat et les longueurs."; return@PrimaryButton }
                val input = ReelInput(decimal(purchase), decimal(length), decimal(remaining ?: length).ifBlank { null })
                if (editing == 0) vm.addReel(reel.id, input, { form = null }) { error = it }
                else vm.updateReel(reel.id, editing, input, { form = null }) { error = it }
            }
            SecondaryButton("Annuler", Modifier.fillMaxWidth()) { form = null }
        } else {
            // La liste va de la plus récente à la plus ancienne.
            PrimaryButton("Ajouter une bobine") { openForm(reel.reels.firstOrNull(), false) }
        }
        ErrorText(refused)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SecondaryButton("Modifier", Modifier.weight(1f)) { onEdit(reel) }
            SecondaryButton("Supprimer", Modifier.weight(1f), color = p.debt) { confirmDelete = true }
        }
    }
    if (confirmDelete) {
        Confirm("Supprimer ${reel.name} ?", "Impossible si une bobine a été enregistrée : retirez-la plutôt de la vente.", "Supprimer",
            onConfirm = { confirmDelete = false; vm.deleteReference(reel.id, onDone) { refused = it } }, onDismiss = { confirmDelete = false })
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
                        SecondaryButton("Refuser", Modifier.weight(1f), color = p.debt) { vm.answerStringing(s.id, false) }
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
                            SecondaryButton("Refuser", Modifier.weight(1f), color = p.debt) { vm.answerLink(l.id, false, null, null) }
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
                    LinkText("Annuler", p.debt) { vm.cancelInvite(i.id) }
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
        Tabs(SPORTS.map { it to it }, sport) { sport = it ?: sport }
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

// Aperçu avec des valeurs d'exemple. Le vrai texte est toujours écrit par le serveur.
private val SAMPLE = mapOf("prenom" to "Léa", "raquette" to "Yonex Astrox 88", "cordage" to "Yonex BG65", "tension" to "11 kg", "montant" to "18 €")
private fun plain(text: String) = java.text.Normalizer.normalize(text, java.text.Normalizer.Form.NFD).replace(Regex("\\p{M}"), "").trim().lowercase()

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ReadyMessageSettings(vm: AppViewModel) {
    val p = LocalPalette.current
    val user = vm.overview?.user ?: return
    var text by remember(user.readyTemplate) { mutableStateOf(TextFieldValue(user.readyTemplate)) }
    var error by remember { mutableStateOf<String?>(null) }
    Panel {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("MESSAGE « RAQUETTE PRÊTE »", style = Type.name, color = p.ink)
            Text("Touchez une information pour l'ajouter dans le texte.", style = Type.small, color = p.muted)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                user.readyFields.forEach { field ->
                    SecondaryButton("{$field}") {
                        val token = "{$field}"
                        text = TextFieldValue(text.text.replaceRange(text.selection.min, text.selection.max, token), TextRange(text.selection.min + token.length))
                        error = null
                    }
                }
            }
            OutlinedTextField(text, { text = it; error = null }, Modifier.fillMaxWidth(), minLines = 8, colors = fieldColors(), shape = ButtonShape, textStyle = Type.body)
            Text("Ce que recevra Léa", style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.muted)
            Text(
                Regex("\\{([^{}]*)\\}").replace(text.text) { m -> if (plain(m.groupValues[1]) == "atelier") user.username else SAMPLE[plain(m.groupValues[1])] ?: m.value },
                style = Type.small, color = p.ink, modifier = Modifier.fillMaxWidth().background(p.surface2, ButtonShape).padding(14.dp),
            )
            Text("Si la raquette est déjà payée, la phrase avec {montant} devient « Tout est déjà réglé ».", style = Type.small, color = p.muted)
            ErrorText(error)
            PrimaryButton("Enregistrer le message", enabled = text.text != user.readyTemplate) { vm.setReadyMessage(text.text, { error = null }) { error = it } }
            LinkText("Remettre le texte de départ") { vm.setReadyMessage("", { error = null }) { error = it } }
        }
    }
}

@Composable
fun LengthSettings(vm: AppViewModel) {
    val p = LocalPalette.current
    val lengths = vm.overview?.lengths.orEmpty()
    var values by remember(lengths) {
        mutableStateOf(SPORTS.flatMap { sport ->
            val l = lengths[sport]
            listOf("full" to l?.fullCm, "mains" to l?.mainsCm, "crosses" to l?.crossesCm).map { (part, cm) -> "${sport}_$part" to (cm?.let { metresValue(it) } ?: "") }
        }.toMap())
    }
    var error by remember { mutableStateOf<String?>(null) }
    Panel {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("LONGUEURS DE CORDAGE", style = Type.name, color = p.ink)
            Text("Mètres retirés de la bobine à chaque raquette faite. En hybride, montants et travers sont retirés chacun de leur bobine.", style = Type.small, color = p.muted)
            SPORTS.forEach { sport ->
                Text(sport, style = Type.small.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("full" to "Simple", "mains" to "Montants", "crosses" to "Travers").forEach { (part, label) ->
                        val key = "${sport}_$part"
                        Field(label, values[key].orEmpty(), { values = values + (key to it) }, Modifier.weight(1f), KeyboardType.Decimal)
                    }
                }
            }
            ErrorText(error)
            SecondaryButton("Enregistrer les longueurs", Modifier.fillMaxWidth()) { vm.setLengths(values, { error = null }) { error = it } }
        }
    }
}

@Composable
fun StockAlertSettings(vm: AppViewModel) {
    val p = LocalPalette.current
    LaunchedEffect(Unit) { vm.loadStock() }
    val user = vm.overview?.user ?: return
    val reels = vm.stock
    var general by remember(user.lowStockPoses) { mutableStateOf("${user.lowStockPoses}") }
    var thresholds by remember(reels) { mutableStateOf(reels.orEmpty().associate { it.id to (it.lowStockPoses?.toString() ?: "") }) }
    var emails by remember(reels) { mutableStateOf(reels.orEmpty().filter { it.lowStockEmail }.map { it.id }.toSet()) }
    var error by remember { mutableStateOf<String?>(null) }
    Panel {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("ALERTES DE STOCK", style = Type.name, color = p.ink)
            Field("M'alerter sous (poses restantes)", general, { general = it; error = null }, keyboard = KeyboardType.Number)
            Text("L'alerte s'affiche sur le plan de travail et dans le stock. Mettez 0 pour ne pas en recevoir.", style = Type.small, color = p.muted)
            if (!reels.isNullOrEmpty()) {
                Text("Par cordage", style = Type.small.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
                Text(
                    "Laissez le seuil vide pour suivre le réglage général. " + if (user.email != null) "Les e-mails partent à ${user.email}." else "Pour recevoir les e-mails, ajoutez une adresse à votre profil.",
                    style = Type.small, color = p.muted,
                )
                reels.forEach { reel ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(reel.name, style = Type.small.copy(fontWeight = FontWeight.ExtraBold), color = p.ink)
                            Text(reel.remaining?.let { "$it pose${if (it > 1) "s" else ""}" } ?: "Non suivi", style = Type.small, color = if (reel.low) p.debt else p.muted)
                        }
                        OutlinedTextField(
                            thresholds[reel.id].orEmpty(), { thresholds = thresholds + (reel.id to it); error = null },
                            Modifier.width(76.dp).semantics { contentDescription = "Seuil pour ${reel.name}, en poses" },
                            singleLine = true, colors = fieldColors(), shape = ButtonShape, placeholder = { Text(general, color = p.muted) },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        )
                        CheckLine("E-mail", reel.id in emails) { on -> emails = if (on) emails + reel.id else emails - reel.id }
                    }
                }
            }
            ErrorText(error)
            SecondaryButton("Enregistrer les alertes", Modifier.fillMaxWidth()) {
                val values = buildMap<String, Any> {
                    put("lowStockPoses", general.trim())
                    thresholds.forEach { (id, value) -> put("threshold_$id", value.trim()); put("email_$id", id in emails) }
                }
                vm.setStockAlerts(values, { error = null }) { error = it }
            }
        }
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
            Text("PROFIL", style = Type.name, color = p.ink)
            Field("Nom d'utilisateur", username, { username = it })
            Field("E-mail", email, { email = it }, keyboard = KeyboardType.Email)
            ErrorText(profileError)
            SecondaryButton("Enregistrer le profil", Modifier.fillMaxWidth()) { vm.updateProfile(username.trim(), email.trim(), { profileError = null }) { profileError = it } }
            user?.reference?.let { Text("Référence cordeur : $it", style = Type.small, color = p.muted) }
        }
    }
    Panel {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("MOT DE PASSE", style = Type.name, color = p.ink)
            Field("Actuel", current, { current = it }, password = true)
            Field("Nouveau", next, { next = it }, password = true)
            Field("Confirmer", confirm, { confirm = it }, password = true)
            ErrorText(passwordError)
            SecondaryButton("Changer le mot de passe", Modifier.fillMaxWidth()) {
                vm.changePassword(current, next, confirm, { current = ""; next = ""; confirm = ""; passwordError = null }) { passwordError = it }
            }
        }
    }
    Panel {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("MARQUES DE RAQUETTES", style = Type.name, color = p.ink)
            Text(vm.overview?.brands.orEmpty().joinToString(" · "), style = Type.small, color = p.ink)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Field("Ajouter une marque", brand, { brand = it }, Modifier.weight(1f), capitalize = true)
                SecondaryButton("Ajouter", Modifier.padding(top = 6.dp)) { vm.addBrand(brand.trim(), { brand = ""; brandError = null }) { brandError = it } }
            }
            ErrorText(brandError)
        }
    }
    SecondaryButton("Exporter mes poses (CSV)", Modifier.fillMaxWidth(), onClick = onExport)
}
