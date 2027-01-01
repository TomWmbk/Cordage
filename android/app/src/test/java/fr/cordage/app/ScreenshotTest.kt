package fr.cordage.app

import android.app.Application
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.android.resources.NightMode
import fr.cordage.app.data.Customer
import fr.cordage.app.data.CustomerDetail
import fr.cordage.app.data.HistoryJob
import fr.cordage.app.data.Job
import fr.cordage.app.data.TimePoint
import fr.cordage.app.data.StateCount
import fr.cordage.app.data.SportLengths
import fr.cordage.app.data.Overview
import fr.cordage.app.data.Invite
import fr.cordage.app.data.LinkRequest
import fr.cordage.app.data.LowStock
import fr.cordage.app.data.Reel
import fr.cordage.app.data.ReelPurchase
import fr.cordage.app.data.Requests
import fr.cordage.app.data.SportStat
import fr.cordage.app.data.StringingRequest
import fr.cordage.app.data.ReelStat
import fr.cordage.app.data.Stats
import fr.cordage.app.data.StockReel
import fr.cordage.app.data.StringCustomer
import fr.cordage.app.data.StringOption
import fr.cordage.app.data.Usage
import fr.cordage.app.data.UsagePoint
import fr.cordage.app.data.UsageRow
import fr.cordage.app.data.UserInfo
import fr.cordage.app.ui.AppViewModel
import fr.cordage.app.ui.ClientDetailScreen
import fr.cordage.app.ui.ClientsScreen
import fr.cordage.app.ui.CordageTheme
import fr.cordage.app.ui.JobScreen
import fr.cordage.app.ui.LocalPalette
import fr.cordage.app.ui.LoginScreen
import fr.cordage.app.ui.NewJobForm
import fr.cordage.app.ui.PlanScreen
import fr.cordage.app.ui.PostedStrings
import fr.cordage.app.ui.SettingsScreen
import fr.cordage.app.ui.ReelUsage
import fr.cordage.app.ui.StatsScreen
import fr.cordage.app.ui.StringPlayers
import fr.cordage.app.ui.StrungString
import fr.cordage.app.ui.StockAlertSettings
import fr.cordage.app.ui.StockScreen
import fr.cordage.app.ui.RequestsScreen
import fr.cordage.app.ui.ReelSheet
import fr.cordage.app.ui.ReferenceSheet
import fr.cordage.app.ui.CustomerEditSheet
import org.junit.Rule
import org.junit.Test
import java.time.LocalDate

class ScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig.PIXEL_6, maxPercentDifference = 0.0)

    private val now = "${LocalDate.now()}T10:00:00.000Z"
    private fun job(id: Int, name: String, sport: String, done: Boolean, paid: Boolean, returned: Boolean, price: Double = 22.0, tension: String = "24", hybrid: Boolean = false) =
        Job(
            id = id, customerId = id, customerName = name, phone = "0612345678", sport = sport, racket = "Babolat Pure Aero",
            racketBrand = "Babolat", racketModel = "Pure Aero", tension = tension,
            stringName = if (hybrid) "Luxilon Alu Power 1.25 / Boyau naturel" else "Luxilon Alu Power 1.25",
            stringSource = "shop", stringId = 1, crossStringSource = if (hybrid) "player" else null, crossPlayerStringName = if (hybrid) "Boyau naturel" else null,
            price = price, receivedCents = if (paid) (price * 100).toInt() else 0, dueCents = if (paid) 0 else (price * 100).toInt(),
            isDone = done, isPaid = paid, isReturned = returned, createdAt = now,
            readyMessage = "Bonjour $name",
        )

    private val jobs = listOf(
        job(1, "Alice Martin", "Tennis", false, false, false),
        job(2, "Karim Benali", "Badminton", true, false, false, 18.0, "11/10.5"),
        job(3, "Nora Petit", "Tennis", true, false, true, 25.0, "23/22", hybrid = true),
        job(4, "Hugo Leroy", "Squash", false, true, false, 20.0),
        job(5, "Léa Durand", "Tennis", true, true, false),
    )
    private val customers = listOf(
        Customer(1, "Alice", "Martin", "0612345678", "Tennis", "24", -2200, 6, now, "Babolat", "Pure Aero", 1, "shop"),
        Customer(2, "Karim", "Benali", null, "Badminton", "11/10.5", 1500, 3, now, "Yonex", "Astrox 88", 2, "shop"),
        Customer(3, "Nora", "Petit", "0698765432", "Tennis", "23/22", 0, 12, "2026-10-02T10:00:00.000Z", "Wilson", "Blade 98", 1, "shop", lastCrossStringSource = "player", lastTension = "23/22"),
        Customer(4, "Hugo", "Leroy", null, "Squash", "13", 0, 1, "2026-08-20T10:00:00.000Z", "Tecnifibre", null, 1, "shop"),
    )
    private val overview = Overview(
        UserInfo("atelier", "atelier@exemple.fr", 12.0, "atelier#4821", "Bonjour {prénom},\n\nVotre raquette {raquette} est prête. Le règlement de {montant} pourra se faire à la remise.\n\n{atelier}", listOf("prénom", "raquette", "cordage", "tension", "montant", "atelier")), 2, listOf(LowStock(2, "Yonex BG80", 2, 5)),
        mapOf("Tennis" to SportLengths(1200, 650, 550), "Badminton" to SportLengths(1000, 500, 500), "Squash" to SportLengths(1000, 500, 500)),
        listOf("Babolat", "Head", "Wilson", "Yonex"), jobs, customers,
        listOf(StringOption(1, "Luxilon Alu Power 1.25", 10.0, 7, 8400), StringOption(2, "Yonex BG80", 6.0, 2, 2350), StringOption(3, "Babolat RPM Blast", 9.0, 14, 16800)),
    )

    private val stock = listOf(
        Reel(1, "Luxilon Alu Power 1.25", "Luxilon", "Alu Power", "Tennis", "1.25", "Monofilament", 10.0, isInStock = true, remaining = 7, poseCm = 1200, remainingCm = 8450, lengthCm = 20000, costPerJob = 4.2, jobsPerWeek = 2.5,
            reels = listOf(ReelPurchase(1, 7500, 20000, 8450, "2026-10-02T10:00:00.000Z"))),
        Reel(2, "Yonex BG80", "Yonex", "BG80", "Badminton", null, "Multifilament", 6.0, isInStock = true, remaining = 2, poseCm = 1000, remainingCm = 2350, lengthCm = 20000, costPerJob = 1.6, jobsPerWeek = 1.0),
        Reel(3, "Babolat RPM Blast", "Babolat", "RPM Blast", "Tennis", "1.25", "Monofilament", 9.0, isInStock = true, remaining = 14, poseCm = 1200, remainingCm = 16800, lengthCm = 20000, costPerJob = 3.9, jobsPerWeek = 0.8),
        Reel(4, "Tecnifibre X-One", "Tecnifibre", "X-One", null, null, "Multifilament", 12.0, isInStock = false, jobsPerWeek = 0.0),
    )

    private fun vm(): AppViewModel {
        val app = Application()
        ContextWrapper::class.java.getDeclaredMethod("attachBaseContext", Context::class.java).apply { isAccessible = true }
            .invoke(app, paparazzi.context)
        return AppViewModel(app).also {
            it.overview = overview
            it.stock = stock
            it.stats = Stats(
                years = listOf(2026, 2025), total = 210, revenue = 4280.0, costs = 1310.0, volume = 196, debt = 65.0, unpaid = 3,
                margin = 2970.0, average = 21.8, customers = 74,
                states = listOf(StateCount("todo", 4), StateCount("done", 206), StateCount("ready-unpaid", 5), StateCount("ready-paid", 2), StateCount("returned-unpaid", 3), StateCount("closed", 196)),
                timeline = listOf(9, 12, 15, 18, 22, 25, 14, 8, 21, 19, 17, 16).mapIndexed { i, v -> TimePoint(listOf("janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc.")[i] + " 26", v, v * 21.8) },
                reels = listOf(ReelStat("Luxilon Alu Power", 58, 1276.0, 240.0, 0), ReelStat("RPM Blast", 41, 861.0, 160.0, 0), ReelStat("Yonex BG80", 36, 648.0, 58.0, 0),
                    ReelStat("Tecnifibre X-One Biphase 1.24", 22, 484.0, 96.0, 0), ReelStat("Head Hawk Touch 1.25", 17, 340.0, 51.0, 0), ReelStat("Bobine du joueur", 12, 144.0, 0.0, 0), ReelStat("Yonex Exbolt 63", 7, 126.0, 14.0, 0), ReelStat("Ashaway SuperNick XL", 3, 60.0, 0.0, 3), ReelStat("Yonex BG65 rose", 0, 0.0, 0.0, 0)),
                sports = listOf(SportStat("Tennis", 128, 3, 4, 119, 2, 47.0), SportStat("Badminton", 61, 1, 2, 57, 1, 18.0), SportStat("Squash", 21, 0, 1, 20, 0, 0.0)),
                week = listOf(31, 28, 22, 18, 41, 52, 18),
                usage = Usage(
                    poses = 196, cm = 221000, reels = 11.05, estimatedCm = 38400,
                    rows = listOf(UsageRow("Luxilon Alu Power 1.25", 84, 100800, 5.04), UsageRow("Yonex BG80", 61, 61000, 3.05), UsageRow("Babolat RPM Blast", 50, 59200, 2.96), UsageRow("Tecnifibre X-One Biphase 1.24", 0, 0, 0.0)),
                    timeline = listOf(9, 12, 15, 18, 22, 25, 14, 8, 21, 19, 17, 16).mapIndexed { i, v -> UsagePoint(listOf("janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc.")[i] + " 26", v, v * 1128, v * .0564) },
                ),
                allReels = listOf(
                    StockReel(1, "Luxilon Alu Power 1.25", 9, "open", 14900, 20000, 8450, "2026-10-02T10:00:00.000Z"),
                    StockReel(2, "Yonex BG80", 17, "open", 6000, 20000, 2350, "2026-06-10T10:00:00.000Z"),
                    StockReel(3, "Babolat RPM Blast", 0, "new", 12000, 20000, 20000, "2026-12-12T10:00:00.000Z"),
                    StockReel(4, "Luxilon Alu Power 1.25", 16, "finished", 14500, 20000, 800, "2026-05-02T10:00:00.000Z"),
                ),
            )
            it.requests = Requests(
                listOf(StringingRequest(1, 2, "Karim Benali", "Badminton", "Yonex Astrox 88", "11/10.5", "Yonex BG80", 18.0, "Je passe samedi matin", now)),
                listOf(LinkRequest(2, "Léa Durand", "lea#1234", "lea@exemple.fr", null)),
                listOf(Invite(3, "Nora Petit", "nora#5521")),
            )
            it.customer = CustomerDetail(
                1, "Alice", "Martin", "0612345678", "alice@exemple.fr", "Tennis", "24", true, -2200,
                listOf("24", "24.5", "24", "23.5", "24", "24").mapIndexed { i, t ->
                    HistoryJob(if (i == 0) 1 else 10 - i, "Tennis", "2026-%02d-05T10:00:00.000Z".format(12 - i * 2), t, "Babolat Pure Aero", "Luxilon Alu Power", 22.0, i != 0, i != 0, i != 0)
                },
            )
        }
    }

    // height : écran plus haut que le téléphone, pour voir une page défilante en entier.
    private fun shot(name: String, night: Boolean = false, height: Int = DeviceConfig.PIXEL_6.screenHeight, content: @Composable (AppViewModel) -> Unit) {
        val model = vm()
        paparazzi.unsafeUpdateConfig(DeviceConfig.PIXEL_6.copy(screenHeight = height, nightMode = if (night) NightMode.NIGHT else NightMode.NOTNIGHT))
        paparazzi.snapshot(name) {
            CordageTheme(if (night) "dark" else "light") {
                Box(Modifier.fillMaxSize().background(LocalPalette.current.bg)) { content(model) }
            }
        }
    }

    @Test fun plan() = shot("plan") { PlanScreen(it, {}, {}, {}, {}) }
    @Test fun planNuit() = shot("plan-nuit", night = true, height = 3400) { PlanScreen(it, {}, {}, {}, {}) }
    @Test fun pose() = shot("detail-pose") { JobScreen(overview, jobs[1], {}, {}, {}, {}, {}, { _, _, _ -> }, {}) }
    @Test fun poseHybride() = shot("detail-pose-hybride", night = true) { JobScreen(overview, jobs[2], {}, {}, {}, {}, {}, { _, _, _ -> }, {}) }
    @Test fun nouvellePose() = shot("nouvelle-pose") { NewJobForm(overview, null) { _, _ -> } }
    @Test fun nouvellePoseClient() = shot("nouvelle-pose-client", night = true) { NewJobForm(overview, customers[1]) { _, _ -> } }
    @Test fun nouvellePoseHybride() = shot("nouvelle-pose-hybride") { NewJobForm(overview, customers[2]) { _, _ -> } }
    @Test fun modifierPose() = shot("modifier-pose") { NewJobForm(overview, null, jobs[2]) { _, _ -> } }
    @Test fun demandes() = shot("demandes") { RequestsScreen(it) {} }
    @Test fun bobine() = shot("bobine") { it.stock = stock; ReelSheet(it, 1, false, {}) {} }
    @Test fun reference() = shot("nouvelle-reference") { ReferenceSheet(it, null) {} }
    @Test fun clientModifier() = shot("client-modifier") { m -> CustomerEditSheet(m, m.customer!!) {} }
    @Test fun clients() = shot("clients") { ClientsScreen(it) {} }
    @Test fun fiche() = shot("fiche-client") { ClientDetailScreen(it, customers[0], {}, {}, {}, {}) }
    @Test fun stock() = shot("stock") { StockScreen(it) }
    @Test fun statsBobines() = shot("stats-bobines", height = 3900) { m -> Column(Modifier.padding(20.dp)) { ReelUsage(m.stats!!, {}) {} } }
    @Test fun statsCordages() = shot("stats-cordages", height = 2200) { m -> Column(Modifier.padding(20.dp)) { PostedStrings(m.stats!!) {} } }
    @Test fun statsJoueurs() = shot("stats-joueurs", night = true) { _ ->
        StringPlayers(StrungString("Yonex BG65 noir", "avec ces filtres", listOf(
            StringCustomer(1, "Karim Benali", 9, "2026-12-20T10:00:00.000Z"), StringCustomer(2, "Anne-Marie Le Gall de Kerangal", 4, "2026-11-02T10:00:00.000Z"), StringCustomer(3, "Zoé Petit", 1, "2026-03-14T10:00:00.000Z"),
        ))) {}
    }
    @Test fun stats() = shot("stats", night = true) { StatsScreen(it) {} }
    @Test fun alertesStock() = shot("alertes-stock") { Column(Modifier.padding(20.dp)) { StockAlertSettings(it) } }
    @Test fun reglages() = shot("reglages") { SettingsScreen(it, {}) {} }
    @Test fun login() = shot("connexion") { LoginScreen(it) }
}
