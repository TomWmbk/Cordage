package fr.cordage.app

import fr.cordage.app.data.ReferenceInput
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.junit.Assert.assertTrue
import org.junit.Test

class ReferenceInputTest {
    @Test fun `la case En vente est toujours envoyee`() {
        for (inStock in listOf(true, false)) {
            val sent = Json.encodeToString(ReferenceInput("Yonex", "BG65", price = 9.0, isInStock = inStock))
            assertTrue(sent, "\"isInStock\":$inStock" in sent)
        }
    }
}
