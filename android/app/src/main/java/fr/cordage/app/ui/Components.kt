package fr.cordage.app.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Build
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Euro
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.TextButton
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import fr.cordage.app.data.Job
import java.text.NumberFormat
import java.util.Locale

private val euroFormat = NumberFormat.getCurrencyInstance(Locale.FRANCE)
fun euro(value: Double): String = euroFormat.format(value).replace(",00", "")
fun euroCents(cents: Int): String = euro(cents / 100.0)

enum class Step(val field: String, val label: String, val icon: ImageVector) {
    Fait("isDone", "Fait", Icons.Outlined.Build),
    Paye("isPaid", "Payé", Icons.Outlined.Euro),
    Rendu("isReturned", "Rendu", Icons.Outlined.CheckCircle),
}

@Composable
fun Step.color(): Color = LocalPalette.current.let { p ->
    when (this) { Step.Fait -> p.fait; Step.Paye -> p.paye; Step.Rendu -> p.rendu }
}

fun Job.has(step: Step) = when (step) { Step.Fait -> isDone; Step.Paye -> isPaid; Step.Rendu -> isReturned }

@Composable
fun stateOf(job: Job): Pair<String, Color> {
    val p = LocalPalette.current
    return when {
        job.isDone && job.isReturned && !job.isPaid -> "Rendue, solde ${euroCents(-job.dueCents)}" to p.paye
        job.isDone && job.isPaid && job.isReturned -> "Terminée" to p.fait
        job.isDone && job.isPaid -> "Prête, payée" to p.rendu
        job.isDone -> "Prête, non payée" to p.fait
        job.isPaid -> "Payée d'avance" to p.muted
        else -> "À corder" to p.muted
    }
}

// Pastille à trois arcs : Fait (gazon), Payé (terre battue), Rendu (Greenset).
@Composable
fun Pastille(job: Job, size: Dp = 36.dp, pulse: Boolean = false) {
    val p = LocalPalette.current
    val colors = Step.entries.map { step ->
        animateColorAsState(if (job.has(step)) step.color() else p.line, tween(300), label = "arc").value
    }
    val wave = remember { Animatable(0f) }
    LaunchedEffect(pulse) {
        if (pulse) repeat(3) { wave.snapTo(0f); wave.animateTo(1f, tween(450)) }
    }
    val waveColor = p.fait
    Canvas(Modifier.size(size)) {
        val stroke = this.size.minDimension * 0.13f
        val inset = stroke / 2 + 1f
        val arcSize = Size(this.size.width - inset * 2, this.size.height - inset * 2)
        val starts = listOf(-90f, 30f, 150f)
        starts.forEachIndexed { i, start ->
            drawArc(colors[i], start + 16f, 88f, false, Offset(inset, inset), arcSize, style = Stroke(stroke, cap = StrokeCap.Round))
        }
        if (wave.value in 0.01f..0.99f) {
            drawCircle(waveColor.copy(alpha = 1f - wave.value), radius = this.size.minDimension / 2 * (1f + wave.value * 1.2f), style = Stroke(3.dp.toPx()))
        }
    }
}

@Composable
fun StepButton(step: Step, on: Boolean, enabled: Boolean, onClick: () -> Unit) {
    val p = LocalPalette.current
    val c = step.color()
    val bg by animateColorAsState(if (on) c else Color.Transparent, tween(250), label = "bg")
    val fg by animateColorAsState(if (on) p.on else p.muted, tween(250), label = "fg")
    Box(
        Modifier
            .size(44.dp)
            .clip(CircleShape)
            .background(bg)
            .border(1.5.dp, if (on) c else p.line, CircleShape)
            .clickable(enabled = enabled, role = Role.Switch, onClick = onClick)
            .semantics {
                contentDescription = step.label
                stateDescription = if (on) "fait" else "à faire"
            },
        contentAlignment = Alignment.Center,
    ) {
        Icon(step.icon, null, tint = if (enabled) fg else fg.copy(alpha = .35f), modifier = Modifier.size(19.dp))
    }
}

@Composable
fun Panel(modifier: Modifier = Modifier, padding: Dp = 14.dp, content: @Composable () -> Unit) {
    val p = LocalPalette.current
    Box(modifier.fillMaxWidth().background(p.surface).border(1.dp, p.line).padding(padding)) { content() }
}

@Composable
fun RowScope.Tile(value: String, label: String, color: Color? = null, selected: Boolean = false, onClick: (() -> Unit)? = null) {
    val p = LocalPalette.current
    val accent = color ?: p.ink
    Column(
        Modifier
            .weight(1f)
            .background(p.surface)
            .border(1.dp, if (selected) accent else p.line)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(horizontal = 10.dp, vertical = 9.dp),
    ) {
        Text(value, style = Type.big, color = if (selected || color != null) accent else p.ink, maxLines = 1)
        Text(label, style = Type.label, color = p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun ScreenHeader(kicker: String, title: String, action: @Composable () -> Unit = {}) {
    val p = LocalPalette.current
    Row(Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 14.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.SpaceBetween) {
        Column(Modifier.weight(1f)) {
            Text(kicker, style = Type.small.copy(fontWeight = FontWeight.Bold), color = p.muted)
            Text(title.uppercase(), style = Type.title, color = p.ink)
        }
        action()
    }
}

@Composable
fun SectionTitle(text: String, sub: String? = null) {
    val p = LocalPalette.current
    Text(text.uppercase(), style = Type.name, color = p.ink)
    if (sub != null) Text(sub, style = Type.small, color = p.muted, modifier = Modifier.padding(bottom = 10.dp))
}

fun metres(cm: Int): String = "${metresValue(cm)} m"
fun metresValue(cm: Int): String = java.math.BigDecimal(cm).movePointLeft(2).stripTrailingZeros().toPlainString().replace('.', ',')

fun fmtMoney(cents: Int): String = if (cents % 100 == 0) "${cents / 100}" else "%d,%02d".format(cents / 100, cents % 100)

@Composable
fun fieldColors() = LocalPalette.current.let { p ->
    OutlinedTextFieldDefaults.colors(
        focusedBorderColor = p.rendu, unfocusedBorderColor = p.line,
        focusedContainerColor = p.surface, unfocusedContainerColor = p.surface,
        focusedTextColor = p.ink, unfocusedTextColor = p.ink,
        focusedLabelColor = p.rendu, unfocusedLabelColor = p.muted,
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
        value, onChange, modifier, singleLine = true, label = { Text(label) }, colors = fieldColors(),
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
        confirmButton = { TextButton(onClick = onConfirm) { Text(action, color = p.paye, fontWeight = FontWeight.ExtraBold) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Annuler", color = p.ink) } },
    )
}

@Composable
fun Chips(options: List<Pair<String?, String>>, selected: String?, onSelect: (String?) -> Unit) {
    val p = LocalPalette.current
    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        options.forEach { (key, label) ->
            FilterChip(selected == key, { onSelect(key) }, { Text(label) },
                colors = FilterChipDefaults.filterChipColors(selectedContainerColor = p.ink, selectedLabelColor = p.bg, labelColor = p.ink))
        }
    }
}

@Composable
fun SheetTitle(text: String) {
    Text(text.uppercase(), style = Type.title.copy(fontSize = Type.big.fontSize), color = LocalPalette.current.ink, modifier = Modifier.padding(bottom = 14.dp))
}

fun Modifier.clickableNoRipple(onClick: () -> Unit) = this.clickable(onClick = onClick)
