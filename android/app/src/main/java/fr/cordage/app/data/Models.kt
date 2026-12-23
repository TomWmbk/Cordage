package fr.cordage.app.data

import kotlinx.serialization.Serializable

@Serializable
data class LoginData(val token: String, val cookieName: String, val username: String)

@Serializable
data class UserInfo(val username: String, val email: String? = null, val laborPrice: Double, val reference: String? = null)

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
    val dueCents get() = maxOf(0, -balanceCents)
}

@Serializable
data class StringOption(val id: Int, val name: String, val price: Double, val remaining: Int? = null)

@Serializable
data class Overview(
    val user: UserInfo,
    val pendingRequests: Int,
    val brands: List<String> = emptyList(),
    val jobs: List<Job>,
    val customers: List<Customer>,
    val strings: List<StringOption>,
)

@Serializable
data class HistoryJob(
    val id: Int,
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
data class ReelPurchase(val id: Int, val purchaseCents: Int, val capacity: Int, val remaining: Int, val createdAt: String)

@Serializable
data class Reel(
    val id: Int,
    val name: String,
    val brand: String = "",
    val model: String = "",
    val gauge: String? = null,
    val type: String? = null,
    val price: Double,
    val reelCost: Double? = null,
    val jobsPerReel: Int? = null,
    val lowStockEmail: Boolean = false,
    val isInStock: Boolean,
    val remaining: Int? = null,
    val capacity: Int,
    val costPerJob: Double? = null,
    val jobsPerWeek: Double,
    val reels: List<ReelPurchase> = emptyList(),
)

@Serializable
data class MonthStat(val month: Int, val volume: Int, val revenue: Double)

@Serializable
data class ReelStat(val name: String, val volume: Int, val revenue: Double, val cost: Double, val unknown: Int)

@Serializable
data class SportStat(val sport: String, val total: Int, val todo: Int, val ready: Int, val returned: Int, val returnedUnpaid: Int, val due: Double)

@Serializable
data class Stats(
    val year: Int,
    val years: List<Int> = emptyList(),
    val sport: String? = null,
    val string: String? = null,
    val total: Int = 0,
    val revenue: Double,
    val costs: Double,
    val volume: Int,
    val outstanding: Double,
    val returnedUnpaid: Double,
    val margin: Double,
    val average: Double,
    val customers: Int,
    val months: List<MonthStat>,
    val reels: List<ReelStat>,
    val sports: List<SportStat> = emptyList(),
    val week: List<Int> = emptyList(),
)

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
    val applyCredit: Boolean = false,
)

@Serializable
data class CustomerInput(val firstName: String, val lastName: String? = null, val phone: String? = null, val email: String? = null, val sport: String)

@Serializable
data class ReferenceInput(
    val brand: String,
    val model: String,
    val gauge: String? = null,
    val type: String? = null,
    val price: Double,
    val reelCost: Double? = null,
    val jobsPerReel: Int? = null,
    val isInStock: Boolean = true,
    val lowStockEmail: Boolean = false,
)

@Serializable
data class ReelInput(val purchasePrice: String, val capacity: Int, val remaining: Int? = null)
