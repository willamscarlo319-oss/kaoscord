package app.kaoscord.xposed

import app.kaoscord.Logger
import app.kaoscord.logger
import app.kaoscord.xposed.api.HostScope
import kotlin.properties.PropertyDelegateProvider
import kotlin.properties.ReadOnlyProperty

class Tweak internal constructor(val name: String, context: HostScope) : HostScope by context {
    val log: Logger = logger(name)
}

class TweakSpec internal constructor(val name: String, private val body: Tweak.() -> Unit) {
    fun applyTo(context: HostScope) {
        val tweak = Tweak(name, context)
        try {
            tweak.body()
        } catch (e: Throwable) {
            tweak.log.e("Tweak '$name' failed to apply", e)
        }
    }
}

fun tweak(body: Tweak.() -> Unit): PropertyDelegateProvider<Any?, ReadOnlyProperty<Any?, TweakSpec>> =
    PropertyDelegateProvider { _, property ->
        val spec = TweakSpec(property.name, body)
        ReadOnlyProperty { _, _ -> spec }
    }
