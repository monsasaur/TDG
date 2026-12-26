import { Ref, useEffect, useState } from "react";
import { AppState, Text, TextInput, TextInputProps, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

/**
 * ช่องกรอกดีไซน์ v2 — กล่องขาวขอบเทาอ่อน (ขอบเข้มเมื่อโฟกัส) มีไอคอนด้านซ้าย · ช่องรหัสผ่านมีปุ่มรูปตา
 * ใช้ในหน้าเข้าสู่ระบบ (DESIGN = "v2" ใน components/designVersion.ts)
 */
interface Props extends TextInputProps {
  icon: keyof typeof Ionicons.glyphMap;
  error?: string;
  secure?: boolean;
  /** ข้อความนำหน้าช่อง แตะหรือลบไม่ได้ เช่น "+66" */
  prefix?: string;
  ref?: Ref<TextInput>;
}

export default function IconField({ icon, error, secure, prefix, ref, onFocus, onBlur, ...inputProps }: Props) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);

  // พับแอปขณะเปิดดูรหัสผ่านอยู่ → กลับมาต้องซ่อนเหมือนเดิม
  useEffect(() => {
    if (!secure) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") setHidden(true);
    });
    return () => sub.remove();
  }, [secure]);

  return (
    <View>
      <View
        className={`flex-row items-center bg-white border rounded-2xl h-[54px] px-4 ${
          error ? "border-[#DC2626]" : focused ? "border-[#292A32]" : "border-[#E5E6E9]"
        }`}
      >
        <Ionicons name={icon} size={20} color="#4B5563" />
        {prefix ? <Text className="text-base text-[#292A32] ml-3">{prefix}</Text> : null}
        <TextInput
          ref={ref}
          placeholderTextColor="#9CA3AF"
          {...inputProps}
          {...(secure ? { secureTextEntry: hidden, autoCapitalize: "none" as const, autoCorrect: false } : null)}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className="flex-1 text-base text-[#292A32] px-3 h-full"
        />
        {secure && (
          <TouchableOpacity
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityLabel={hidden ? "แสดงรหัสผ่าน" : "ซ่อนรหัสผ่าน"}
          >
            <Ionicons name={hidden ? "eye-off-outline" : "eye-outline"} size={20} color="#858891" />
          </TouchableOpacity>
        )}
      </View>
      {error ? <Text className="text-xs text-[#DC2626] mt-1.5 ml-1">{error}</Text> : null}
    </View>
  );
}
