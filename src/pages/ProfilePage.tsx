import { useEffect, useState } from "react";
import { useAuth, authFetch } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { User, Lock, Save } from "lucide-react";

interface ProfileData {
  user_id: number;
  email: string;
  full_name: string;
  role: string;
  status: string;
  created_at: string;
  last_login: string | null;
}

export function ProfilePage() {
  const { token, user: authUser } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [fullName, setFullName] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    authFetch("/api/auth/me", token)
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) {
          setProfile(data);
          setFullName(data.full_name);
        }
      });
  }, [token]);

  async function handleSaveProfile() {
    setProfileMsg("");
    setProfileLoading(true);
    try {
      const res = await authFetch("/api/auth/me", token!, {
        method: "PUT",
        body: JSON.stringify({ full_name: fullName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setProfile((p) => p ? { ...p, full_name: fullName } : p);
      setProfileMsg("Profil berhasil diperbarui");
    } catch (err: any) {
      setProfileMsg(err.message);
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleChangePassword() {
    setPasswordMsg("");
    setPasswordError("");
    if (newPassword.length < 8) {
      setPasswordError("Password baru minimal 8 karakter");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi password tidak cocok");
      return;
    }
    setPasswordLoading(true);
    try {
      const res = await authFetch("/api/auth/me", token!, {
        method: "PUT",
        body: JSON.stringify({
          full_name: fullName,
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPasswordMsg("Password berhasil diubah");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setPasswordError(err.message);
    } finally {
      setPasswordLoading(false);
    }
  }

  if (!profile) return <div className="text-muted-foreground">Memuat data...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Profil Saya</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left side — Edit Profil & Ganti Password */}
        <div className="lg:col-span-2 space-y-6">
          {/* Edit Profile */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Edit Profil</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Nama Lengkap</Label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              {profileMsg && (
                <div className="p-3 text-sm rounded-md bg-muted">{profileMsg}</div>
              )}
              <Button onClick={handleSaveProfile} disabled={profileLoading} className="gap-2">
                <Save size={14} />
                {profileLoading ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </CardContent>
          </Card>

          {/* Change Password */}
          <Card>
            <CardHeader className="flex flex-row items-center gap-2">
              <Lock size={20} className="text-muted-foreground" />
              <CardTitle className="text-base">Ganti Password</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Password Saat Ini</Label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Masukkan password saat ini"
                />
              </div>
              <Separator />
              <div className="space-y-2">
                <Label>Password Baru</Label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                />
              </div>
              <div className="space-y-2">
                <Label>Konfirmasi Password Baru</Label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                />
              </div>
              {passwordError && (
                <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">{passwordError}</div>
              )}
              {passwordMsg && (
                <div className="p-3 text-sm text-green-700 bg-green-50 rounded-md">{passwordMsg}</div>
              )}
              <Button onClick={handleChangePassword} disabled={passwordLoading} className="gap-2">
                <Lock size={14} />
                {passwordLoading ? "Mengubah..." : "Ganti Password"}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right side — Informasi Akun */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader className="flex flex-row items-center gap-2">
              <User size={20} className="text-muted-foreground" />
              <CardTitle className="text-base">Informasi Akun</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="space-y-1">
                <span className="text-muted-foreground">Email</span>
                <div className="font-medium">{profile.email}</div>
              </div>
              <Separator />
              <div className="space-y-1">
                <span className="text-muted-foreground">Role</span>
                <div>
                  <Badge variant="outline" className="capitalize">{profile.role.replace("_", " ")}</Badge>
                </div>
              </div>
              <Separator />
              <div className="space-y-1">
                <span className="text-muted-foreground">Status</span>
                <div>
                  <Badge variant={profile.status === "active" ? "default" : "secondary"}>{profile.status}</Badge>
                </div>
              </div>
              <Separator />
              <div className="space-y-1">
                <span className="text-muted-foreground">Terakhir Login</span>
                <div className="font-medium">
                  {profile.last_login ? new Date(profile.last_login + "Z").toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : "Belum pernah"}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
