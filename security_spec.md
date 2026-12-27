# Security Specification — BukuNilai

## 1. Data Invariants
1. Hanya pengguna Google dengan `email_verified == true` yang dapat mengajukan akses atau melakukan penulisan data.
2. Hak akses `Admin` hanya diberikan kepada email bootstrap (`71riadi.red@gmail.com`) dengan `email_verified == true` atau UID yang tercatat di `/admins/{uid}`. Pengguna tidak boleh menetapkan sendiri peran `admin`.
3. Hak akses `Guru Aktif` hanya berlaku jika dokumen `/teachers/{uid}` ada dan memiliki `status == 'active'`.
4. PII (`email`) hanya disimpan di `/teacherRequests/{userId}` dan hanya boleh dibaca oleh pemilik dokumen (`request.auth.uid == userId`) atau `Admin`.
5. Setiap dokumen nilai (`/grades/{gradeId}`) wajib merujuk ke `studentId` yang benar-benar ada di `/students/{studentId}` pada saat pembuatan.
6. Nilai `tugas`, `ulanganHarian`, `mid`, dan `asesmen` wajib berupa angka dalam rentang `0..100`. Nilai `jumlah` wajib cocok dengan penjumlahan keempat komponen (toleransi floating point `<= 0.01`), dan `rataRata` wajib dalam rentang `0..100`.
7. Semua field `createdBy` dan `createdAt` bersifat immutable setelah pembuatan; seluruh `createdAt`/`updatedAt` wajib menggunakan `request.time`.
8. Tidak ada blanket read (`isSignedIn()`), semua `allow list` dibatasi berdasarkan peran (`isAdmin()`, `isActiveTeacher()`) atau kepemilikan (`resource.data.userId == request.auth.uid`).

## 2. The "Dirty Dozen" Attack Payloads (All MUST Return `PERMISSION_DENIED`)
1. **Self-Admin Escalation**: `POST /admins/{attackerUid}` dengan `{ userId: attackerUid, grantedBy: attackerUid, createdAt: serverTimestamp() }`.
2. **Self-Approve Teacher**: `POST /teachers/{attackerUid}` oleh non-admin dengan `{ status: 'active', ... }`.
3. **Spoofed Admin Email (Unverified)**: Token dengan `email: '71riadi.red@gmail.com'` tetapi `email_verified: false` mencoba menulis `/settings/grading`.
4. **Shadow Field Injection on Grade**: `POST /grades/g1` dengan field ekstra `{ isVerified: true }` di luar skema blueprint.
5. **Pre-Approved Request Status Spoof**: `POST /teacherRequests/{uid}` oleh user baru dengan `{ status: 'approved' }`.
6. **Cross-User PII Read**: `GET /teacherRequests/{otherUid}` oleh guru aktif atau pengguna non-admin.
7. **Orphaned Grade Write**: `POST /grades/g_orphan` dengan `studentId: 'does_not_exist'`.
8. **Score Range Poisoning**: `PATCH /grades/g1` dengan `{ tugas: 150, jumlah: 390, rataRata: 97.5 }`.
9. **Tampered Total (`jumlah`)**: `POST /grades/g2` dengan `{ tugas: 80, ulanganHarian: 80, mid: 80, asesmen: 80, jumlah: 400, rataRata: 80 }`.
10. **Immutable Owner Rewrite**: `PATCH /grades/g1` oleh guru mengubah `createdBy` menjadi UID pengguna lain.
11. **Client-Forged Timestamp**: `POST /students/s1` dengan `createdAt: new Date('2020-01-01')` bukan `request.time`.
12. **Teacher Deleting Grade or Student**: `DELETE /grades/g1` atau `DELETE /students/s1` oleh guru (bukan admin).
