import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  InputAccessoryView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import AuthField from "../components/AuthField";
import PhoneInput from "../components/PhoneInput";
import SpinningLogo from "../components/SpinningLogo";
import { useAuth } from "../contexts/AuthContext";
import { phoneTypingError, rememberedPhone, rememberPhone, sanitizePhoneInput, toE164TH } from "../lib/phone";
import { BTN } from "../components/buttonTheme";
import IconField from "../components/IconField";
import { V2, V2C } from "../components/designVersion";

const RING_SIZE = 140;

/** กด back ซ้ำภายในเวลานี้ = ออกจากแอป (Android) */
const EXIT_WINDOW_MS = 2000;

/** แป้นตัวเลขของ iOS ไม่มีปุ่มขวาล่าง — ใช้แถบ "ถัดไป" เหนือแป้นแทน */
const PHONE_ACCESSORY_ID = "welcome-phone-next";

/**
 * หน้าแรกของคนที่ยังไม่ได้ login — เข้าสู่ระบบได้ในหน้านี้เลย (เบอร์ + รหัสผ่าน) และมีปุ่มสมัครใช้งานแยกชัด
 * เดิมแยกเป็นหน้า welcome (กรอกเบอร์) → หน้า login (กรอกเบอร์ซ้ำ + รหัสผ่าน) · /login ยังอยู่แต่ส่งกลับมาที่นี่
 * login แล้วยังไม่มีบ้าน → หน้าเริ่มต้นใช้งาน (สร้างบ้าน / เข้าร่วมบ้าน)
 */
export default function WelcomeScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [phone, setPhone] = useState(rememberedPhone);
  const [password, setPassword] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  // เปลี่ยน key = ช่องรหัสผ่านเริ่มใหม่แบบซ่อนตัวอักษร
  const [passwordKey, setPasswordKey] = useState(0);
  const passwordRef = useRef<TextInput>(null);

  // หน้านี้ยังค้างอยู่ใต้หน้าสมัคร — กลับมาแล้วใช้เบอร์ที่แก้ล่าสุดจากหน้านั้น
  useFocusEffect(
    useCallback(() => {
      const latest = rememberedPhone();
      setPhone(latest);
      setPhoneError(phoneTypingError(latest));
    }, []),
  );

  // Android: กด back ครั้งแรกเตือนก่อน กดซ้ำใน 2 วินาทีจึงออก · มีหน้าก่อนหน้า (เปิดมาจากตั้งค่า) ย้อนกลับตามปกติ
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;
      let lastBack = 0;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (router.canGoBack()) return false;
        const now = Date.now();
        if (now - lastBack < EXIT_WINDOW_MS) return false;
        lastBack = now;
        ToastAndroid.show("กดย้อนกลับอีกครั้งเพื่อออกจากแอป", ToastAndroid.SHORT);
        return true;
      });
      return () => sub.remove();
    }, [router]),
  );

  const onChangePhone = (t: string) => {
    const next = sanitizePhoneInput(t);
    setPhone(next);
    rememberPhone(next);
    setPhoneError(phoneTypingError(next));
    setFormError("");
  };

  const focusPassword = () => passwordRef.current?.focus();

  const filled = phone.length > 0 && password.length > 0;

  const handleSubmit = async () => {
    if (busy) return;
    if (V2) {
      // v2: กดได้ตลอด แล้วบอกว่าขาดอะไรใต้ช่องนั้น (สเปคหัวข้อ Screen 1)
      const pe = !phone ? "กรุณากรอกเบอร์โทรศัพท์" : !toE164TH(phone) ? "กรุณาตรวจสอบเบอร์โทรศัพท์" : "";
      const we = !password ? "กรุณากรอกรหัสผ่าน" : "";
      setPhoneError(pe);
      setPasswordError(we);
      if (pe || we) return;
    } else {
      if (!filled) return;
      if (!toE164TH(phone)) {
        setPhoneError("เบอร์โทรศัพท์ไม่ถูกต้อง");
        return;
      }
    }
    setBusy(true);
    setFormError("");
    const res = await signIn(phone, password);
    if (!res.ok) {
      setBusy(false);
      setFormError(res.message);
      return;
    }
    // เข้าได้แล้วไม่ต้องจำเบอร์ — ออกจากระบบแล้วช่องเบอร์ต้องว่าง
    rememberPhone("");
    // ล้างหน้านี้ออกจาก stack — กดย้อนจากหน้าถัดไปแล้วไม่วนกลับมาหน้า login
    if (router.canDismiss()) router.dismissAll();
    // ไม่มีบ้านก็เข้าหน้าหลักได้ — ระบบสร้างบ้านพื้นฐาน "บ้าน" ให้เอง (app/_layout.tsx)
    router.replace("/home" as any);
  };

  const goRegister = () => {
    // ไม่ทิ้งรหัสผ่านค้างไว้ในหน้าที่อยู่ข้างใต้
    setPassword("");
    setPasswordError("");
    setFormError("");
    setPasswordKey((k) => k + 1);
    router.push("/register" as any);
  };

  // ทางลัดตอนพัฒนา — เข้าแอปโดยไม่มีบัญชี (ใช้ได้จนกว่าจะรัน accounts.sql · หลังจากนั้นจะไม่เห็นข้อมูลอะไร)
  // ไม่มีในแอปที่ build ออกไปจริง (__DEV__ เป็น false)
  const skipLogin = () => router.replace("/home" as any);

  // ดีไซน์ v2 (components/designVersion.ts) — ตรรกะเดียวกับด้านล่างทุกอย่าง ต่างแค่หน้าตา
  if (V2) {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-white">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 28, paddingTop: 72, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="items-center mb-4">
            <SpinningLogo size={120} />
          </View>
          <Text className="text-[26px] font-bold text-[#292A32] text-center">เข้าสู่ระบบ</Text>
          <Text className="text-sm text-[#858891] text-center mt-1.5 mb-8">
            รับการแจ้งเตือนเมื่อมีคนในบ้านล้ม
          </Text>

          <IconField
            icon="call-outline"
            prefix="+66"
            placeholder="08X XXX XXXX"
            accessibilityLabel="เบอร์โทรศัพท์"
            value={phone}
            error={phoneError}
            keyboardType="number-pad"
            // เผื่อวาง "+66 81-234-5678" หรือข้อความที่มีเบอร์ปน — sanitizePhoneInput ตัดเหลือ ≤ 10 หลักเอง
            maxLength={40}
            textContentType="telephoneNumber"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={focusPassword}
            inputAccessoryViewID={Platform.OS === "ios" ? PHONE_ACCESSORY_ID : undefined}
            onChangeText={onChangePhone}
          />
          <View className="mt-3">
            <IconField
              key={passwordKey}
              ref={passwordRef}
              icon="lock-closed-outline"
              placeholder="รหัสผ่าน"
              value={password}
              error={passwordError}
              secure
              textContentType="password"
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={handleSubmit}
              onChangeText={(t) => {
                setPassword(t);
                setPasswordError("");
                setFormError("");
              }}
            />
          </View>

          {formError ? (
            <Text accessibilityLiveRegion="polite" className="text-sm text-[#DC2626] text-center mt-4 leading-5">{formError}</Text>
          ) : null}

          <TouchableOpacity
            className={`h-[54px] rounded-2xl justify-center items-center mt-6 ${busy ? V2C.darkDisabled : V2C.dark}`}
            onPress={handleSubmit}
            disabled={busy}
            accessibilityRole="button"
            activeOpacity={0.85}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="text-base font-semibold text-white">เข้าสู่ระบบ</Text>
            )}
          </TouchableOpacity>

          <View className="flex-row items-center my-5">
            <View className="flex-1 h-px bg-[#E5E6E9]" />
            <Text className="text-xs text-[#9CA3AF] mx-3">หรือ</Text>
            <View className="flex-1 h-px bg-[#E5E6E9]" />
          </View>

          <TouchableOpacity
            className="h-[54px] rounded-2xl justify-center items-center bg-white border border-[#E5E6E9]"
            onPress={goRegister}
            disabled={busy}
            activeOpacity={0.8}
          >
            <Text className="text-base font-semibold text-[#292A32]">สมัครใช้งาน</Text>
          </TouchableOpacity>

          {__DEV__ && (
            <TouchableOpacity onPress={skipLogin} hitSlop={12} className="items-center mt-6">
              <Text className="text-xs text-[#9CA3AF]">ข้ามการเข้าสู่ระบบ (เฉพาะตอนพัฒนา)</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        {Platform.OS === "ios" && (
          <InputAccessoryView nativeID={PHONE_ACCESSORY_ID}>
            <View className="flex-row justify-end bg-[#F2F3F5] border-t border-[#E5E6E9] px-4 py-2.5">
              <TouchableOpacity onPress={focusPassword} hitSlop={10} accessibilityRole="button">
                <Text className="text-base font-semibold text-[#292A32]">ถัดไป</Text>
              </TouchableOpacity>
            </View>
          </InputAccessoryView>
        )}
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-white"
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 32, paddingTop: 64, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="items-center mb-5">
          <SpinningLogo size={RING_SIZE} paused={dropdownOpen} />
        </View>

        <Text className="text-[28px] font-bold text-ink text-center mb-2">
          ยินดีต้อนรับสู่ Middle
        </Text>
        <Text className="text-sm text-sub text-center leading-[22px] mb-7">
          เข้าสู่ระบบเพื่อรับการแจ้งเตือนเหตุฉุกเฉิน{"\n"}และการล้มของคนในบ้าน
        </Text>

        <PhoneInput
          value={phone}
          error={phoneError}
          onChangeText={onChangePhone}
          onDropdownChange={setDropdownOpen}
        />

        <View className="mt-5">
          <AuthField
            label="รหัสผ่าน"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setFormError("");
            }}
            secure
            textContentType="password"
            autoComplete="current-password"
            returnKeyType="go"
            onSubmitEditing={handleSubmit}
          />
        </View>

        {formError ? (
          <Text className="text-sm text-danger text-center mt-5 leading-5">{formError}</Text>
        ) : null}

        <TouchableOpacity
          className={`h-[52px] rounded-[28px] justify-center items-center mt-8 ${
            filled ? BTN.solid : BTN.solidMuted
          }`}
          onPress={handleSubmit}
          disabled={!filled || busy}
          activeOpacity={0.8}
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="text-base font-semibold text-white">เข้าสู่ระบบ</Text>
          )}
        </TouchableOpacity>

        <View className="flex-row items-center my-5">
          <View className="flex-1 h-px bg-line" />
          <Text className="text-xs text-[#AAAAAA] mx-3">ยังไม่มีบัญชี</Text>
          <View className="flex-1 h-px bg-line" />
        </View>

        <TouchableOpacity
          className={`h-[52px] rounded-[28px] justify-center items-center border ${BTN.outline}`}
          onPress={goRegister}
          disabled={busy}
          activeOpacity={0.8}
        >
          <Text className={`text-base font-semibold ${BTN.outlineText}`}>สมัครใช้งาน</Text>
        </TouchableOpacity>

        {__DEV__ && (
          <TouchableOpacity onPress={skipLogin} hitSlop={12} className="items-center mt-6">
            <Text className="text-xs text-[#AAAAAA]">ข้ามการเข้าสู่ระบบ (เฉพาะตอนพัฒนา)</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
