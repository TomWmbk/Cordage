-keepattributes *Annotation*, InnerClasses
-keepclassmembers class fr.cordage.app.data.** {
    *** Companion;
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class fr.cordage.app.data.**$$serializer { *; }
