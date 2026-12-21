/**
 * Tabbed account Settings page with responsive mobile list navigation and desktop sidebar tabs.
 */

import { useRef, useState } from "react";
import {
    Bell,
    Camera,
    ChevronLeft,
    ChevronRight,
    HardDrive,
    Lock,
    Palette,
    SlidersHorizontal,
    ScanSearch,
    User,
} from "lucide-react";
import { api } from "../../services";
import { useAuth } from "../../context/AuthContext";
import { Avatar, Field, Note, Spinner, useBusy } from "../../components/ui";
import { refreshUsage } from "../../utils";
import { AiPrivacy } from "./AiPrivacy";
import { MediaQuality } from "./MediaQuality";
import { PageHead } from "./PageHead";
import { StorageSummary } from "./StorageSummary";
import { ThemePicker } from "./ThemePicker";

const TABS = [
    ["Profile", User],
    ["Security", Lock],
    ["Notifications", Bell],
    ["Storage", HardDrive],
    ["Quality", SlidersHorizontal],
    ["AI & Privacy", ScanSearch],
    ["Appearance", Palette],
];

export function Settings() {
    const { user, setUser, logout } = useAuth();
    const [busy, run] = useBusy();
    const [picked, setPicked] = useState(null),
        [msg, setMsg] = useState({});
    const avatarInput = useRef(null);
    const uploadAvatar = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            setMsg({ error: "Only image files are allowed" });
            return;
        }
        if (file.size > 5 * 1024 ** 2) {
            setMsg({ error: "Image must be 5 MB or smaller" });
            return;
        }
        setMsg({});
        await run("avatar", async () => {
            try {
                setUser(await api("/users/me/avatar", { method: "PUT", body: file }));
                refreshUsage();
                setMsg({ text: "Profile photo updated" });
            } catch (x) {
                setMsg({ error: x.message });
            }
        });
    };
    const removeAvatar = () => {
        setMsg({});
        run("avatar", async () => {
            try {
                setUser(await api("/users/me/avatar", { method: "DELETE" }));
                setMsg({ text: "Profile photo removed" });
            } catch (x) {
                setMsg({ error: x.message });
            }
        });
    };
    // md+: sidebar always has a section selected. Small screens: null shows the list.
    const tab = picked || "Profile",
        setTab = (t) => {
            setPicked(t);
            setMsg({});
        };
    const submit = (path, method, after) => async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.target));
        await run(path, async () => {
            try {
                await after(await api(path, { method, body }));
            } catch (x) {
                setMsg({ error: x.message });
            }
        });
    };
    const pref = (k, label, apply) => (
        <label className="flex items-center gap-3 text-sm">
            <input
                type="checkbox"
                className="size-4 accent-brand"
                defaultChecked={localStorage.getItem(k) === "1"}
                onChange={(e) => {
                    localStorage.setItem(k, e.target.checked ? "1" : "0");
                    apply?.(e.target.checked);
                    setMsg({ text: "Saved on this device" });
                }}
            />
            {label}
        </label>
    );
    return (
        <>
            <PageHead title="Settings" />
            <div className="card grid gap-6 !p-0 md:grid-cols-[13rem_1fr]">
                {/* small screens: Instagram-style list, one tappable row per option */}
                <nav
                    aria-label="Settings sections"
                    className={`md:hidden ${picked ? "hidden" : ""}`}
                >
                    <ul className="divide-y divide-slate-100">
                        {TABS.map(([t, I]) => (
                            <li key={t}>
                                <button
                                    type="button"
                                    onClick={() => setTab(t)}
                                    className="flex w-full items-center gap-3 px-5 py-4 text-left text-sm font-medium transition-colors hover:bg-slate-50 active:bg-slate-100"
                                >
                                    <span className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-600">
                                        <I className="size-[18px]" />
                                    </span>
                                    <span className="flex-1">{t}</span>
                                    <ChevronRight className="size-4 text-slate-400" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </nav>
                {/* md+: sidebar tabs */}
                <div
                    role="tablist"
                    aria-label="Settings sections"
                    className="hidden gap-1 p-3 md:flex md:flex-col md:border-r"
                >
                    {TABS.map(([t, I]) => (
                        <button
                            key={t}
                            role="tab"
                            aria-selected={t === tab}
                            onClick={() => setTab(t)}
                            className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${t === tab ? "bg-blue-50 text-brand" : "text-slate-600 hover:bg-slate-50"}`}
                        >
                            <I className="size-4" />
                            {t}
                        </button>
                    ))}
                </div>
                <div
                    className={`space-y-6 p-5 md:block md:space-y-5 md:p-7 md:pl-1 ${picked ? "" : "max-md:hidden"}`}
                >
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            className="icon-btn md:hidden!"
                            aria-label="Back to settings"
                            onClick={() => {
                                setPicked(null);
                                setMsg({});
                            }}
                        >
                            <ChevronLeft className="size-5" />
                        </button>
                        <h2 className="text-lg font-semibold">{tab}</h2>
                    </div>
                    {tab === "Profile" && (
                        <>
                            <div className="flex flex-wrap items-center gap-4">
                                <Avatar
                                    name={user.name}
                                    src={user.avatarUrl}
                                    className="size-14 text-xl"
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-semibold">{user.name}</p>
                                    <p className="truncate text-sm text-slate-500">
                                        {user.email}
                                    </p>
                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                        <input
                                            ref={avatarInput}
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={uploadAvatar}
                                        />
                                        <button
                                            type="button"
                                            className="btn2 !px-3 !py-1.5 text-xs"
                                            disabled={!!busy}
                                            onClick={() => avatarInput.current?.click()}
                                        >
                                            {busy === "avatar" ? (
                                                <Spinner />
                                            ) : (
                                                <Camera className="size-3.5" />
                                            )}
                                            {user.avatarUrl ? "Change photo" : "Upload photo"}
                                        </button>
                                        {user.avatarUrl && (
                                            <button
                                                type="button"
                                                className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                                                disabled={!!busy}
                                                onClick={removeAvatar}
                                            >
                                                Remove
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <form
                                className="max-w-md space-y-4"
                                onSubmit={submit("/users/me", "PATCH", (d) => {
                                    setUser(d);
                                    setMsg({ text: "Profile saved" });
                                })}
                            >
                                <Field
                                    label="Full name"
                                    name="name"
                                    maxLength={50}
                                    defaultValue={user.name}
                                />
                                <Field label="Email" type="email" value={user.email} disabled />
                                <button className="btn" disabled={!!busy}>
                                    {busy && <Spinner />}Update profile
                                </button>
                            </form>
                        </>
                    )}
                    {tab === "Security" && (
                        <form
                            className="max-w-md space-y-4"
                            onSubmit={submit("/users/me/password", "POST", logout)}
                        >
                            <Field
                                label="Current password"
                                name="currentPassword"
                                type="password"
                            />
                            <Field
                                label="New password"
                                name="newPassword"
                                type="password"
                                minLength={8}
                            />
                            <button className="btn" disabled={!!busy}>
                                {busy && <Spinner />}Change password
                            </button>
                        </form>
                    )}
                    {tab === "Notifications" && (
                        <div className="space-y-4">
                            {pref("notify-upload", "Email me when processing finishes")}
                            {pref("notify-share", "Email me before a sharing link expires")}
                        </div>
                    )}
                    {tab === "Storage" && <StorageSummary />}
                    {tab === "Quality" && <MediaQuality />}
                    {tab === "AI & Privacy" && <AiPrivacy />}
                    {tab === "Appearance" && (
                        <div className="space-y-5">
                            <ThemePicker />
                            {pref("large-text", "Larger text", (on) => {
                                document.documentElement.style.fontSize = on ? "112%" : "";
                            })}
                        </div>
                    )}
                    <Note error={msg.error}>{msg.text}</Note>
                </div>
            </div>
        </>
    );
}
