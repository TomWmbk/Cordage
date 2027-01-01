package fr.cordage.app.ui

import android.content.res.Configuration
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import fr.cordage.app.R

@Immutable
data class Palette(
    val bg: Color, val surface: Color, val surface2: Color, val ink: Color, val muted: Color, val line: Color,
    val fait: Color, val paye: Color, val rendu: Color, val on: Color, val debt: Color,
    // Panneau sombre qui porte l'information principale de chaque écran.
    val panel: Color, val onPanel: Color, val panelMuted: Color, val panelLine: Color, val panelAccent: Color, val onPanelAccent: Color, val panelDebt: Color,
)

val LightPalette = Palette(
    bg = Color(0xFFF3F0E8), surface = Color(0xFFFBFAF6), surface2 = Color(0xFFE8E5DC), ink = Color(0xFF171C19),
    muted = Color(0xFF5F645F), line = Color(0xFFD8D5CC), fait = Color(0xFF1E6B3C), paye = Color(0xFFB3471A),
    rendu = Color(0xFF2462A6), on = Color.White, debt = Color(0xFFB91C1C),
    panel = Color(0xFF171C19), onPanel = Color.White, panelMuted = Color(0xFFC9C6BF), panelLine = Color(0xFF3A413C),
    panelAccent = Color(0xFF9ED3A9), onPanelAccent = Color(0xFF171C19), panelDebt = Color(0xFFFCA5A5),
)
val DarkPalette = Palette(
    bg = Color(0xFF0E1110), surface = Color(0xFF181C1A), surface2 = Color(0xFF222825), ink = Color(0xFFECEAE2),
    muted = Color(0xFF9AA29B), line = Color(0xFF2E3430), fait = Color(0xFF8FC79B), paye = Color(0xFFE07A4F),
    rendu = Color(0xFF7FA9E0), on = Color(0xFF0E1110), debt = Color(0xFFFCA5A5),
    panel = Color(0xFF222825), onPanel = Color(0xFFECEAE2), panelMuted = Color(0xFFB9BFB8), panelLine = Color(0xFF3F4742),
    panelAccent = Color(0xFF8FC79B), onPanelAccent = Color(0xFF0E1110), panelDebt = Color(0xFFFCA5A5),
)

val LocalPalette = staticCompositionLocalOf { LightPalette }

val Display = FontFamily(Font(R.font.barlow_condensed_bold, FontWeight.Bold))

@OptIn(ExperimentalTextApi::class)
private fun manrope(weight: Int) = Font(
    R.font.manrope, FontWeight(weight),
    variationSettings = FontVariation.Settings(FontVariation.weight(weight)),
)

@OptIn(ExperimentalTextApi::class)
val Body = FontFamily(manrope(400), manrope(600), manrope(700), manrope(800))

object Type {
    val title = TextStyle(fontFamily = Display, fontSize = 36.sp, lineHeight = 36.sp)
    val name = TextStyle(fontFamily = Display, fontSize = 20.sp, lineHeight = 21.sp)
    val big = TextStyle(fontFamily = Display, fontSize = 28.sp, lineHeight = 28.sp)
    val body = TextStyle(fontFamily = Body, fontSize = 15.sp, lineHeight = 21.sp)
    val small = TextStyle(fontFamily = Body, fontSize = 13.sp, lineHeight = 18.sp)
    val label = TextStyle(fontFamily = Body, fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.Bold)
}

@Composable
fun isDark(mode: String) = when (mode) {
    "dark" -> true
    "light" -> false
    else -> isSystemInDarkTheme()
}

@Composable
fun CordageTheme(mode: String, content: @Composable () -> Unit) {
    val dark = isDark(mode)
    val p = if (dark) DarkPalette else LightPalette
    val scheme = if (dark) {
        darkColorScheme(primary = p.ink, onPrimary = p.bg, secondary = p.fait, background = p.bg, surface = p.surface,
            onSurface = p.ink, onBackground = p.ink, outline = p.line, surfaceVariant = p.surface2, error = p.paye,
            surfaceContainer = p.surface, surfaceContainerHigh = p.surface, surfaceContainerLow = p.surface)
    } else {
        lightColorScheme(primary = p.ink, onPrimary = p.bg, secondary = p.fait, background = p.bg, surface = p.surface,
            onSurface = p.ink, onBackground = p.ink, outline = p.line, surfaceVariant = p.surface2, error = p.paye,
            surfaceContainer = p.surface, surfaceContainerHigh = p.surface, surfaceContainerLow = p.surface)
    }
    // Les fiches qui s'ouvrent par-dessus lisent le thème du téléphone : on leur donne celui de l'app.
    val phone = LocalConfiguration.current
    val configuration = remember(phone, dark) {
        Configuration(phone).apply {
            uiMode = (uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or (if (dark) Configuration.UI_MODE_NIGHT_YES else Configuration.UI_MODE_NIGHT_NO)
        }
    }
    androidx.compose.runtime.CompositionLocalProvider(LocalPalette provides p, LocalConfiguration provides configuration) {
        MaterialTheme(
            colorScheme = scheme,
            typography = Typography(
                bodyLarge = Type.body.copy(fontSize = 16.sp),
                bodyMedium = Type.body,
                bodySmall = Type.small,
                labelLarge = Type.body.copy(fontWeight = FontWeight.ExtraBold),
                labelMedium = Type.label,
                titleLarge = Type.name,
            ),
            content = content,
        )
    }
}
