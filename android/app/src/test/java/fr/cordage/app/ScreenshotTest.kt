package fr.cordage.app

import android.app.Application
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.android.resources.NightMode
import fr.cordage.app.data.Customer
import fr.cordage.app.data.CustomerDetail
import fr.cordage.app.data.HistoryJob
import fr.cordage.app.data.Job
import fr.cordage.app.data.MonthStat
import fr.cordage.app.data.Overview
import fr.cordage.app.data.Reel
import fr.cordage.app.data.ReelStat
import fr.cordage.app.data.Stats
import fr.cordage.app.data.StringOption
import fr.cordage.app.data.UserInfo
import fr.cordage.app.ui.AppViewModel
import fr.cordage.app.ui.ClientDetailScreen
import fr.cordage.app.ui.ClientsScreen
import fr.cordage.app.ui.CordageTheme
import fr.cordage.app.ui.JobDetail
import fr.cordage.app.ui.LocalPalette
import fr.cordage.app.ui.LoginScreen
import fr.cordage.app.ui.NewJobForm
import fr.cordage.app.ui.PlanScreen
import fr.cordage.app.ui.SettingsScreen
import fr.cordage.app.ui.StatsScreen
import fr.cordage.app.ui.StockScreen
import org.junit.Rule
import org.junit.Test
import java.time.LocalDate

class ScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig.PIXEL_6, maxPercentDifference = 0.0)

    private val now = "${LocalDate.now()}T10:00:00.000Z"
    private fun job(id: Int, name: String, sport: String, done: Boolean, paid: Boolean, returned: Boolean, price: Double = 22.0, tension: String = "24") =
        Job(id, id, name, "0612345678", sport, "Babolat Pure Aero", tension, "Luxilon Alu Power", price, if (paid) 0 else (price * 100).toInt(), done, paid, returned, now)

    private val jobs = listOf(
        job(1, "Alice Martin", "Tennis", false, false, false),
        job(2, "Karim Benali", "Badminton", true, false, false, 18.0, "11/10.5"),
        job(3, "Nora Petit", "Tennis", true, false, true, 25.0, "23/22"),
        job(4, "Hugo Leroy", "Squash", false, true, false, 20.0),
        job(5, "Léa Durand", "Tennis", true, true, false),
    )
    private val customers = listOf(
        Customer(1, "Alice", "Martin", "0612345678", "Tennis", "24", -2200, 6, now, "Babolat", "Pure Aero", 1, "shop"),
        Customer(2, "Karim", "Benali", null, "Badminton", "11/10.5", -1800, 3, now, "Yonex", "Astrox 88", 2, "shop"),
        Customer(3, "Nora", "Petit", "0698765432", "Tennis", "23/22", 0, 12, "2026-10-02T10:00:00.000Z", "Wilson", "Blade 98", null, "player"),
        Customer(4, "Hugo", "Leroy", null, "Squash", "13", 0, 1, "2026-08-20T10:00:00.000Z", "Tecnifibre", null, 1, "shop"),
    )
    private val overview = Overview(
        UserInfo("atelier", 12.0, "CRD-4821"), 2, jobs, customers,
        listOf(StringOption(1, "Luxilon Alu Power 1.25", 10.0, 7), StringOption(2, "Yonex BG80", 6.0, 2), StringOption(3, "Babolat RPM Blast", 9.0, 14)),
    )

    private fun vm(): AppViewModel {
        val app = Application()
        ContextWrapper::class.java.getDeclaredMethod("attachBaseContext", Context::class.java).apply { isAccessible = true }
            .invoke(app, paparazzi.context)
        return AppViewModel(app).also {
            it.overview = overview
            it.stock = listOf(
                Reel(1, "Luxilon Alu Power 1.25", "Monofilament", 10.0, true, 7, 18, 4.2, 2.5),
                Reel(2, "Yonex BG80", "Badminton", 6.0, true, 2, 20, 1.6, 1.0),
                Reel(3, "Babolat RPM Blast", "Monofilament", 9.0, true, 14, 18, 3.9, 0.8),
                Reel(4, "Tecnifibre X-One", "Multifilament", 12.0, false, null, 0, null, 0.0),
            )
            it.stats = Stats(
                2026, 4280.0, 1310.0, 196, 142.0, 61.0, 2970.0, 21.8, 74,
                listOf(9, 12, 15, 18, 22, 25, 14, 8, 21, 19, 17, 16).mapIndexed { i, v -> MonthStat(i + 1, v, v * 21.8) },
                listOf(ReelStat("Luxilon Alu Power", 58, 1276.0, 240.0, 0), ReelStat("RPM Blast", 41, 861.0, 160.0, 0), ReelStat("Yonex BG80", 36, 648.0, 58.0, 0)),
            )
            it.customer = CustomerDetail(
                1, "Alice", "Martin", "0612345678", null, "Tennis", "24", -2200,
                listOf("24", "24.5", "24", "23.5", "24", "24").mapIndexed { i, t ->
                    HistoryJob(10 - i, "2026-%02d-05T10:00:00.000Z".format(12 - i * 2), t, "Babolat Pure Aero", "Luxilon Alu Power", 22.0, true, i != 0, true)
                },
            )
        }
    }

    private fun shot(name: String, night: Boolean = false, content: @Composable (AppViewModel) -> Unit) {
        val model = vm()
        paparazzi.unsafeUpdateConfig(DeviceConfig.PIXEL_6.copy(nightMode = if (night) NightMode.NIGHT else NightMode.NOTNIGHT))
        paparazzi.snapshot(name) {
            CordageTheme(if (night) "dark" else "light") {
                Box(Modifier.fillMaxSize().background(LocalPalette.current.bg)) { content(model) }
            }
        }
    }

    @Test fun plan() = shot("plan") { PlanScreen(it, {}, {}) }
    @Test fun planNuit() = shot("plan-nuit", night = true) { PlanScreen(it, {}, {}) }
    @Test fun pose() = shot("detail-pose") { JobDetail(jobs[2], {}, {}, {}, {}) }
    @Test fun nouvellePose() = shot("nouvelle-pose") { NewJobForm(overview, null) { _, _ -> } }
    @Test fun nouvellePoseClient() = shot("nouvelle-pose-client", night = true) { NewJobForm(overview, customers[1]) { _, _ -> } }
    @Test fun clients() = shot("clients") { ClientsScreen(it) {} }
    @Test fun fiche() = shot("fiche-client") { ClientDetailScreen(it, customers[0], {}, {}, {}, {}) }
    @Test fun stock() = shot("stock") { StockScreen(it) }
    @Test fun stats() = shot("stats", night = true) { StatsScreen(it) }
    @Test fun reglages() = shot("reglages") { SettingsScreen(it) }
    @Test fun login() = shot("connexion") { LoginScreen(it) }
}
