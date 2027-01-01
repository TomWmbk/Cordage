package fr.cordage.app.data

import kotlinx.serialization.Serializable

@Serializable
data class LoginData(val token: String, val cookieName: String, val username: String)

@Serializable
data class SportLengths(val fullCm: Int, val mainsCm: Int, val crossesCm: Int)

@Serializable
data class UserInfo(val username: String, val email: String? = null, val laborPrice: Double, val reference: String? = null, val readyTemplate: String = "", val readyFields: List<String> = emptyList(), val lowStockPoses: Int = 5)

@Serializable
data class Job(
    val id: Int,
    val customerId: Int,
    val customerName: String,
    val phone: String? = null,
    val sport: String,
    val racket: String,
    val racketBrand: String = "",
    val racketModel: String? = null,
    val tension: String,
    val stringName: String? = null,
    val stringSource: String = "shop",
    val stringId: Int? = null,
    val playerStringName: String? = null,
    val crossStringSource: String? = null,
    val crossStringId: Int? = null,
    val crossPlayerStringName: String? = null,
    val price: Double,
    val discount: Double = 0.0,
    val priceLocked: Boolean = false,
    val receivedCents: Int = 0,
    val dueCents: Int,
    val isDone: Boolean,
    val isPaid: Boolean,
    val isReturned: Boolean,
    val createdAt: String,
    val readyMessage: String? = null,
) {
    val hybrid get() = crossStringSource != null
}

@Serializable
data class Customer(
    val id: Int,
    val firstName: String,
    val lastName: String? = null,
    val phone: String? = null,
    val sport: String,
    val defaultTension: String? = null,
    val balanceCents: Int,
    val jobCount: Int,
    val lastJobAt: String? = null,
    val lastRacketBrand: String? = null,
    val lastRacketModel: String? = null,
    val lastStringId: Int? = null,
    val lastStringSource: String? = null,
    val lastPlayerStringName: String? = null,
    val lastCrossStringSource: String? = null,
    val lastCrossStringId: Int? = null,
    val lastTension: String? = null,
) {
    val fullName get() = listOfNotNull(firstName, lastName).joinToString(" ")
}

@Serializable
data class StringOption(val id: Int, val name: String, val price: Double, val remaining: Int? = null, val longestCm: Int? = null, val sport: String? = null)

// Cordage passé sous son seuil d'alerte, en poses restantes.
@Serializable
data class LowStock(val id: Int, val name: String, val poses: Int, val threshold: Int)

@Serializable
data class Overview(
    val user: UserInfo,
    val pendingRequests: Int,
    val lowStock: List<LowStock> = emptyList(),
    val lengths: Map<String, SportLengths> = emptyMap(),
    val brands: List<String> = emptyList(),
    val jobs: List<Job>,
    val customers: List<Customer>,
    val strings: List<StringOption>,
) {
    private val dues by lazy { jobs.groupingBy { it.customerId }.fold(0) { sum, job -> sum + job.dueCents } }

    // « À encaisser » se lit toujours sur le plan de travail : la liste des clients, leur fiche et les stats
    // ne peuvent pas donner un autre montant, même avec une version plus ancienne du site.
    val dueCents get() = dues.values.sum()
    fun balanceOf(customer: Customer): Int = dues[customer.id]?.takeIf { it > 0 }?.let { -it } ?: maxOf(0, customer.balanceCents)
}

@Serializable
data class HistoryJob(
    val id: Int,
    val sport: String = "",
    val createdAt: String,
    val tension: String,
    val racket: String,
    val stringName: String? = null,
    val price: Double,
    val isDone: Boolean,
    val isPaid: Boolean,
    val isReturned: Boolean,
)

@Serializable
data class CustomerDetail(
    val id: Int,
    val firstName: String,
    val lastName: String? = null,
    val phone: String? = null,
    val email: String? = null,
    val sport: String,
    val defaultTension: String? = null,
    val linked: Boolean = false,
    val balanceCents: Int,
    val jobs: List<HistoryJob>,
) {
    val fullName get() = listOfNotNull(firstName, lastName).joinToString(" ")
}

@Serializable
data class ReelPurchase(val id: Int, val purchaseCents: Int, val lengthCm: Int, val remainingCm: Int, val createdAt: String)

@Serializable
data class Reel(
    val id: Int,
    val name: String,
    val brand: String = "",
    val model: String = "",
    val sport: String? = null,
    val gauge: String? = null,
    val type: String? = null,
    val price: Double,
    val lowStockEmail: Boolean = false,
    // Seuil propre à ce cordage (vide : seuil général), puis celui qui s'applique.
    val lowStockPoses: Int? = null,
    val alertPoses: Int = 5,
    val isInStock: Boolean,
    // Poses restantes à la longueur du sport ; les longueurs font foi.
    val remaining: Int? = null,
    val poseCm: Int = 0,
    val remainingCm: Int? = null,
    val lengthCm: Int = 0,
    val costPerJob: Double? = null,
    val jobsPerWeek: Double,
    val reels: List<ReelPurchase> = emptyList(),
) {
    val low get() = remaining != null && (remaining == 0 || remaining < alertPoses)
}

@Serializable
data class TimePoint(val label: String, val volume: Int, val revenue: Double)

// Joueur pour qui un cordage a été posé.
@Serializable
data class StringCustomer(val id: Int, val name: String, val volume: Int, val lastAt: String)

@Serializable
data class ReelStat(val name: String, val volume: Int, val revenue: Double, val cost: Double, val unknown: Int, val customers: List<StringCustomer> = emptyList())

@Serializable
data class SportStat(val sport: String, val total: Int, val todo: Int, val ready: Int, val returned: Int, val unpaid: Int = 0, val due: Double)

@Serializable
data class StateCount(val state: String, val count: Int)

@Serializable
data class StatJob(
    val id: Int,
    val customerId: Int,
    val customerName: String,
    val sport: String,
    val racket: String,
    val price: Double,
    val dueCents: Int,
    val isReturned: Boolean,
    val createdAt: String,
)

@Serializable
data class UsageRow(val name: String, val poses: Int, val cm: Int, val reels: Double, val customers: List<StringCustomer> = emptyList())

@Serializable
data class UsagePoint(val label: String, val poses: Int, val cm: Int, val reels: Double)

// Cordage de l'atelier consommé sur la période ; estimatedCm : poses sans longueur enregistrée.
@Serializable
data class Usage(
    val poses: Int = 0,
    val cm: Int = 0,
    val reels: Double = 0.0,
    val estimatedCm: Int = 0,
    val unit: String = "month",
    val rows: List<UsageRow> = emptyList(),
    val timeline: List<UsagePoint> = emptyList(),
)

// status : "open" (entamée), "new" ou "finished".
@Serializable
data class StockReel(
    val id: Int,
    val name: String,
    val poses: Int,
    val status: String,
    val purchaseCents: Int,
    val lengthCm: Int,
    val remainingCm: Int,
    val createdAt: String,
    val customers: List<StringCustomer> = emptyList(),
)

@Serializable
data class Stats(
    val years: List<Int> = emptyList(),
    val total: Int = 0,
    val revenue: Double,
    val costs: Double,
    val volume: Int,
    val debt: Double,
    // Les anciennes versions du site comptent à part les raquettes pas encore rendues.
    val upcoming: Double = 0.0,
    val unpaid: Int = 0,
    val margin: Double,
    val average: Double,
    val customers: Int,
    val states: List<StateCount> = emptyList(),
    val jobs: List<StatJob> = emptyList(),
    val timeline: List<TimePoint> = emptyList(),
    val reels: List<ReelStat>,
    val sports: List<SportStat> = emptyList(),
    val week: List<Int> = emptyList(),
    // Absent des anciennes versions du site.
    val usage: Usage? = null,
    val allReels: List<StockReel> = emptyList(),
) {
    val due get() = debt + upcoming
}

data class StatsFilter(val period: String = "all", val sport: String? = null, val string: String? = null, val state: String? = null)

@Serializable
data class StringingRequest(
    val id: Int,
    val customerId: Int,
    val customerName: String,
    val sport: String,
    val racket: String,
    val tension: String,
    val stringName: String,
    val estimate: Double,
    val message: String? = null,
    val createdAt: String,
)

@Serializable
data class LinkRequest(val id: Int, val name: String, val reference: String? = null, val email: String? = null, val phone: String? = null)

@Serializable
data class Invite(val id: Int, val customerName: String? = null, val reference: String? = null)

@Serializable
data class Requests(val stringing: List<StringingRequest>, val links: List<LinkRequest>, val invites: List<Invite>) {
    val count get() = stringing.size + links.size
}

@Serializable
data class NewJob(
    val customerId: Int? = null,
    val firstName: String,
    val lastName: String? = null,
    val sport: String,
    val racketBrand: String,
    val racketModel: String? = null,
    val tension: String,
    val stringSource: String,
    val stringId: Int? = null,
    val playerStringName: String? = null,
    val hybrid: Boolean = false,
    val crossStringSource: String? = null,
    val crossStringId: Int? = null,
    val crossPlayerStringName: String? = null,
    val discount: Double? = null,
    val received: String? = null,
    // Lu par les anciennes versions du site ; les nouvelles déduisent le crédit toutes seules.
    val applyCredit: Boolean = false,
)

@Serializable
data class CustomerInput(val firstName: String, val lastName: String? = null, val phone: String? = null, val email: String? = null, val sport: String)

@Serializable
data class ReferenceInput(
    val brand: String,
    val model: String,
    val sport: String? = null,
    val gauge: String? = null,
    val type: String? = null,
    val price: Double,
    val isInStock: Boolean = true,
    val lowStockEmail: Boolean = false,
    // Première bobine, en mètres, à la création seulement.
    val purchasePrice: String? = null,
    val length: String? = null,
    val remainingLength: String? = null,
)

@Serializable
data class ReelInput(val purchasePrice: String, val length: String, val remainingLength: String? = null)
