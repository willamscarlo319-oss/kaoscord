package app.kaoscord.xposed.api

import org.luckypray.dexkit.DexKitBridge
import org.luckypray.dexkit.query.FindClass
import org.luckypray.dexkit.query.FindField
import org.luckypray.dexkit.query.FindMethod
import org.luckypray.dexkit.result.ClassData
import org.luckypray.dexkit.result.FieldData
import org.luckypray.dexkit.result.MethodData
import org.luckypray.dexkit.wrap.DexClass
import org.luckypray.dexkit.wrap.DexField
import org.luckypray.dexkit.wrap.DexMethod
import java.lang.reflect.Field
import java.lang.reflect.Method

interface DexFinder {
    val classLoader: ClassLoader

    fun <R : Any, T> findValue(
        key: String,
        encode: (R) -> String,
        decode: (String) -> T,
        query: DexKitBridge.() -> R?,
    ): T?

    fun findClass(query: FindClass.() -> Unit): Class<*>? {
        val find = FindClass().apply(query)
        return findValue(
            "class:${find.hashKey()}",
            ClassData::descriptor,
            { DexClass(it).getInstance(classLoader) },
        ) { findClass(find).singleOrNull() }
    }

    fun findMethod(query: FindMethod.() -> Unit): Method? {
        val find = FindMethod().apply(query)
        return findValue(
            "method:${find.hashKey()}",
            MethodData::descriptor,
            { DexMethod(it).getMethodInstance(classLoader).apply { isAccessible = true } },
        ) { findMethod(find).singleOrNull() }
    }

    fun findField(query: FindField.() -> Unit): Field? {
        val find = FindField().apply(query)
        return findValue(
            "field:${find.hashKey()}",
            FieldData::descriptor,
            { DexField(it).getFieldInstance(classLoader).apply { isAccessible = true } },
        ) { findField(find).singleOrNull() }
    }

    fun findString(key: String, query: DexKitBridge.() -> String?): String? = findValue(key, { it }, { it }, query)
}
