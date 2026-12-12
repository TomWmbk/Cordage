package fr.cordage.app.data

import kotlinx.serialization.Serializable

@Serializable
data class LoginData(val token: String, val cookieName: String, val username: String)

@Serializable
data class UserInfo(val username: String, val laborPrice: Double, val reference: String? = null)

@Serializable
data class Job(
    val id: Int,
    val customerId: Int,
    val customerName: String,
    val phone: String? = null,
    val sport: String,
    val racket: String,
    val tension: String,
    val stringName: String? = null,
    val price: Double,
    val dueCents: Int,
    val isDone: Boolean,
    val isPaid: Boolean,
    val isReturned: Boolean,
    val createdAt: String,
)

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
    val balanceCents: Int,
    val jobs: List<HistoryJob>,
) {
    val fullName get() = listOfNotNull(firstName, lastName).joinToString(" ")
}

@Serializable
data class Reel(
    val id: Int,
    val name: String,
    val type: String? = null,
    val price: Double,
    val isInStock: Boolean,
    val remaining: Int? = null,
    val capacity: Int,
    val costPerJob: Double? = null,
    val jobsPerWeek: Double,
)

@Serializable
data class MonthStat(val month: Int, val volume: Int, val revenue: Double)

@Serializable
data class ReelStat(val name: String, val volume: Int, val revenue: Double, val cost: Double, val unknown: Int)

@Serializable
data class Stats(
    val year: Int,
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
)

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
    val discount: Double? = null,
    val received: String? = null,
)
