package fr.cordage.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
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
    val fait: Color, val paye: Color, val rendu: Color, val on: Color,
)

val LightPalette = Palette(
    bg = Color(0xFFEFEDE6), surface = Color(0xFFFAF9F5), surface2 = Color(0xFFF2F0E9), ink = Color(0xFF151917),
    muted = Color(0xFF6B706B), line = Color(0xFFDCD8CC), fait = Color(0xFF1E6B3C), paye = Color(0xFFC4501F),
    rendu = Color(0xFF2462A6), on = Color.White,
)
val DarkPalette = Palette(
    bg = Color(0xFF0E1110), surface = Color(0xFF181C1A), surface2 = Color(0xFF222825), ink = Color(0xFFECEAE2),
    muted = Color(0xFF9AA29B), line = Color(0xFF2E3430), fait = Color(0xFF8FC79B), paye = Color(0xFFE07A4F),
    rendu = Color(0xFF7FA9E0), on = Color(0xFF0E1110),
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
fun CordageTheme(mode: String, content: @Composable () -> Unit) {
    val dark = when (mode) {
        "dark" -> true
        "light" -> false
        else -> isSystemInDarkTheme()
    }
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
    androidx.compose.runtime.CompositionLocalProvider(LocalPalette provides p) {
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
