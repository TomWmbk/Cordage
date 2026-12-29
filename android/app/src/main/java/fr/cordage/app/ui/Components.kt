package fr.cordage.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import java.text.NumberFormat
import java.util.Locale

private val euroFormat = NumberFormat.getCurrencyInstance(Locale.FRANCE)
fun euro(value: Double): String = euroFormat.format(value).replace(",00", "")
fun euroCents(cents: Int): String = euro(cents / 100.0)
fun signedCents(cents: Int): String = (if (cents > 0) "+" else "") + euroCents(cents)

fun metres(cm: Int): String = "${metresValue(cm)} m"
fun metresValue(cm: Int): String = java.math.BigDecimal(cm).movePointLeft(2).stripTrailingZeros().toPlainString().replace('.', ',')
fun fmtMoney(cents: Int): String = if (cents % 100 == 0) "${cents / 100}" else "%d,%02d".format(cents / 100, cents % 100)

val ButtonShape = RoundedCornerShape(4.dp)
val PanelShape = RoundedCornerShape(6.dp)

@Composable
private fun ActionButton(text: String, background: Color, content: Color, modifier: Modifier, height: Dp, enabled: Boolean, border: Color?, onClick: () -> Unit) {
    Box(
        modifier.heightIn(min = height).clip(ButtonShape).background(if (enabled) background else background.copy(alpha = background.alpha * .5f))
            .then(if (border != null) Modifier.border(1.dp, border, ButtonShape) else Modifier)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick).padding(horizontal = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(text, style = Type.body.copy(fontWeight = FontWeight.ExtraBold), color = content, textAlign = TextAlign.Center)
    }
}

@Composable
fun PrimaryButton(text: String, modifier: Modifier = Modifier.fillMaxWidth(), enabled: Boolean = true, onClick: () -> Unit) {
    val p = LocalPalette.current
    ActionButton(text, p.ink, p.bg, modifier, 52.dp, enabled, null, onClick)
}

// Action principale posée sur un panneau sombre.
@Composable
fun AccentButton(text: String, modifier: Modifier = Modifier.fillMaxWidth(), enabled: Boolean = true, onClick: () -> Unit) {
    val p = LocalPalette.current
    ActionButton(text, p.panelAccent, p.onPanelAccent, modifier, 56.dp, enabled, null, onClick)
}

@Composable
fun SecondaryButton(text: String, modifier: Modifier = Modifier, color: Color? = null, enabled: Boolean = true, onClick: () -> Unit) {
    val p = LocalPalette.current
    ActionButton(text, Color.Transparent, color ?: p.ink, modifier, 46.dp, enabled, color ?: p.ink, onClick)
}

@Composable
fun LinkText(text: String, color: Color = LocalPalette.current.ink, onClick: () -> Unit) {
    Box(Modifier.heightIn(min = 44.dp).clickable(role = Role.Button, onClick = onClick), contentAlignment = Alignment.CenterStart) {
        Text(text, style = Type.small.copy(fontWeight = FontWeight.Bold, textDecoration = androidx.compose.ui.text.style.TextDecoration.Underline), color = color)
    }
}

@Composable
fun Panel(modifier: Modifier = Modifier, padding: Dp = 16.dp, content: @Composable () -> Unit) {
    val p = LocalPalette.current
    Box(modifier.fillMaxWidth().clip(PanelShape).background(p.surface).border(1.dp, p.line, PanelShape).padding(padding)) { content() }
}

@Composable
fun RowScope.Figure(value: String, label: String, color: Color? = null) {
    val p = LocalPalette.current
    Column(Modifier.weight(1f)) {
        Text(value, style = Type.big, color = color ?: p.onPanel, maxLines = 1)
        Text(label, style = Type.small, color = p.panelMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun ScreenHeader(kicker: String?, title: String, action: @Composable () -> Unit = {}) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 14.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.SpaceBetween) {
        Column(Modifier.weight(1f)) {
            if (kicker != null) Text(kicker, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.muted)
            Text(title.uppercase(), style = Type.title, color = p.ink)
        }
        action()
    }
}

// En-tête sombre d'une fiche : retour à gauche, action à droite, puis le contenu.
@Composable
fun PanelHeader(onBack: () -> Unit, action: String?, onAction: () -> Unit = {}, content: @Composable () -> Unit) {
    val p = LocalPalette.current
    Column(Modifier.fillMaxWidth().background(p.panel).padding(horizontal = 20.dp).padding(top = 8.dp, bottom = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Retour", tint = p.onPanel) }
            if (action != null) TextButton(onClick = onAction) { Text(action, style = Type.body.copy(fontWeight = FontWeight.Bold), color = p.onPanel) }
        }
        content()
    }
}

@Composable
fun SectionTitle(text: String, sub: String? = null) {
    val p = LocalPalette.current
    Text(text.uppercase(), style = Type.name, color = p.ink)
    if (sub != null) Text(sub, style = Type.small, color = p.muted, modifier = Modifier.padding(bottom = 10.dp))
}

@Composable
fun Gauge(ratio: Float, color: Color, track: Color, modifier: Modifier = Modifier) {
    Box(modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)).background(track)) {
        Box(Modifier.fillMaxWidth(ratio.coerceIn(0f, 1f)).height(8.dp).clip(RoundedCornerShape(4.dp)).background(color))
    }
}

@Composable
fun fieldColors() = LocalPalette.current.let { p ->
    OutlinedTextFieldDefaults.colors(
        focusedBorderColor = p.ink, unfocusedBorderColor = p.muted.copy(alpha = .6f),
        focusedContainerColor = p.surface, unfocusedContainerColor = p.surface,
        focusedTextColor = p.ink, unfocusedTextColor = p.ink,
        focusedLabelColor = p.ink, unfocusedLabelColor = p.muted,
        cursorColor = p.ink,
    )
}

@Composable
fun Field(
    label: String,
    value: String,
    onChange: (String) -> Unit,
    modifier: Modifier = Modifier.fillMaxWidth(),
    keyboard: KeyboardType = KeyboardType.Text,
    capitalize: Boolean = false,
    password: Boolean = false,
) {
    OutlinedTextField(
        value, onChange, modifier, singleLine = true, label = { Text(label) }, colors = fieldColors(), shape = ButtonShape,
        visualTransformation = if (password) PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = KeyboardOptions(keyboardType = keyboard, capitalization = if (capitalize) KeyboardCapitalization.Words else KeyboardCapitalization.None),
    )
}

@Composable
fun Confirm(title: String, text: String, action: String, onConfirm: () -> Unit, onDismiss: () -> Unit) {
    val p = LocalPalette.current
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = p.surface,
        title = { Text(title, style = Type.name, color = p.ink) },
        text = { Text(text, style = Type.body, color = p.muted) },
        confirmButton = { TextButton(onClick = onConfirm) { Text(action, color = p.debt, fontWeight = FontWeight.ExtraBold) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Annuler", color = p.ink) } },
    )
}

// Onglets en texte, soulignés quand ils sont choisis : le même repère que sur le site.
@Composable
fun Tabs(options: List<Pair<String?, String>>, selected: String?, onSelect: (String?) -> Unit) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(20.dp)) {
        options.forEach { (key, label) ->
            val on = key == selected
            Box(
                Modifier.heightIn(min = 44.dp).selectable(on, role = Role.Tab) { onSelect(key) }
                    .drawBehind { if (on) drawRect(p.fait, Offset(0f, size.height - 3.dp.toPx()), Size(size.width, 3.dp.toPx())) },
                contentAlignment = Alignment.Center,
            ) {
                Text(label, style = Type.body.copy(fontWeight = if (on) FontWeight.ExtraBold else FontWeight.Bold), color = if (on) p.ink else p.muted, maxLines = 1)
            }
        }
    }
}

@Composable
fun SheetTitle(text: String) {
    Text(text.uppercase(), style = Type.title.copy(fontSize = Type.big.fontSize), color = LocalPalette.current.ink, modifier = Modifier.padding(bottom = 14.dp))
}

@Composable
fun DetailLine(label: String, value: String) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = Type.small, color = p.muted)
        Text(value, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.ink, textAlign = TextAlign.End, modifier = Modifier.weight(1f).padding(start = 12.dp))
    }
}
