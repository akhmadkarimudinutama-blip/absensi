const $=id=>document.getElementById(id);
const baca=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
const simpan=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){alert('Gagal menyimpan: memori penuh');return false}};
let siswa=baca('siswa',[]),absen=baca('absen',{}),sampel=[],jalan=false,sibuk=false,arah='user',siap=false;
const hariIni=()=>new Date().toLocaleDateString('sv-SE');

async function kamera(){
  $('v').srcObject?.getTracks().forEach(t=>t.stop());
  try{$('v').srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:arah,width:480}})}
  catch(e){$('info').textContent='Kamera tidak bisa dibuka. Izinkan akses kamera.'}
}
$('ganti').onclick=()=>{arah=arah==='user'?'environment':'user';kamera()};

async function wajah(){
  const r=await faceapi.detectAllFaces($('v'),new faceapi.TinyFaceDetectorOptions({inputSize:224}))
    .withFaceLandmarks(true).withFaceDescriptors();
  return r.length===1?r[0].descriptor:null;
}

function segar(){
  const kelas=[...new Set(siswa.map(s=>s.kelas))].sort(),pilih=$('kAbsen').value;
  $('kAbsen').replaceChildren(new Option('Semua kelas',''),...kelas.map(k=>new Option(k,k)));
  $('kAbsen').value=kelas.includes(pilih)?pilih:'';
  $('daftarSiswa').replaceChildren(...siswa.map(s=>{
    const li=document.createElement('li'),b=document.createElement('button');
    li.textContent=`${s.nama} (${s.kelas})`;b.textContent='Hapus';
    b.onclick=()=>{if(confirm('Hapus '+s.nama+'?')){siswa=siswa.filter(x=>x!==s);simpan('siswa',siswa);segar()}};
    li.append(b);return li}));
  const h=absen[$('tgl').value]||{};
  $('jumlah').textContent=`Hadir ${siswa.filter(s=>h[s.nis]).length} dari ${siswa.length} siswa`;
}

document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));
  ['absen','daftar','rekap'].forEach(t=>$(t).hidden=t!==b.dataset.t);
  $('cam').hidden=b.dataset.t==='rekap';
  if(b.dataset.t!=='absen')berhenti();
  segar();
});

$('ambil').onclick=async()=>{
  const nis=$('nis').value.trim(),nama=$('nama').value.trim(),kelas=$('kelas').value.trim().toUpperCase();
  if(!siap)return alert('Model belum siap');
  if(!nis||!nama||!kelas)return alert('Isi NIS, nama, dan kelas dulu');
  if(!sampel.length&&siswa.some(s=>s.nis===nis))return alert('NIS sudah terdaftar');
  $('ambil').disabled=true;
  const d=await wajah();
  $('ambil').disabled=false;
  if(!d)return alert('Pastikan hanya ada satu wajah dan cahaya cukup');
  sampel.push(Array.from(d,x=>+x.toFixed(4)));
  if(sampel.length===3){
    siswa.push({nis,nama,kelas,d:sampel});
    if(simpan('siswa',siswa)){alert(nama+' tersimpan');$('nis').value=$('nama').value=''}else siswa.pop();
    sampel=[];segar();
  }
  $('ambil').textContent=`Ambil wajah (${sampel.length}/3)`;
};
['nis','nama','kelas'].forEach(i=>$(i).oninput=()=>{sampel=[];$('ambil').textContent='Ambil wajah (0/3)'});

function berhenti(){jalan=false;$('mulai').textContent='Mulai absen';$('pesan').textContent=''}
async function putar(){
  if(sibuk)return;sibuk=true;
  let lalu=null;
  while(jalan){
    const d=await wajah();
    if(!jalan)break;
    let cocok=null,jarak=0.5;
    if(d)for(const s of siswa){
      if($('kAbsen').value&&s.kelas!==$('kAbsen').value)continue;
      for(const c of s.d){const j=faceapi.euclideanDistance(d,c);if(j<jarak){jarak=j;cocok=s}}
    }
    if(cocok&&cocok===lalu){
      const t=hariIni();absen[t]=absen[t]||{};
      if(!absen[t][cocok.nis]){
        absen[t][cocok.nis]=new Date().toTimeString().slice(0,8);simpan('absen',absen);navigator.vibrate?.(150);
      }
      $('pesan').textContent=`✔ ${cocok.nama} (${cocok.kelas}) ${absen[t][cocok.nis]}`;
    }else $('pesan').textContent=d?(cocok?'Tahan sebentar…':'Wajah tidak dikenali'):'Hadapkan satu wajah ke kamera';
    lalu=cocok;
    await new Promise(r=>setTimeout(r,200));
  }
  sibuk=false;
}
$('mulai').onclick=()=>{
  if(!siap)return alert('Model belum siap');
  if(jalan)return berhenti();
  jalan=true;$('mulai').textContent='Berhenti';putar();
};

function unduh(nama,isi){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([isi]));a.download=nama;a.click();
}
$('tgl').value=hariIni();$('tgl').onchange=segar;
$('csv').onclick=()=>{
  const t=$('tgl').value,h=absen[t]||{};
  const q=x=>'"'+String(x).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
  const baris=siswa.map(s=>[s.nis,s.nama,s.kelas,h[s.nis]?'Hadir':'Belum absen',h[s.nis]||''].map(q).join(','));
  unduh(`absensi-${t}.csv`,'\ufeffNIS,Nama,Kelas,Status,Jam\n'+baris.join('\n'));
};
$('cadang').onclick=()=>unduh(`cadangan-${hariIni()}.json`,JSON.stringify({siswa,absen}));
$('pulih').onchange=async e=>{
  try{
    const d=JSON.parse(await e.target.files[0].text());
    if(!Array.isArray(d.siswa))throw 0;
    if(!confirm('Ganti data sekarang dengan cadangan?'))return;
    siswa=d.siswa;absen=d.absen||{};simpan('siswa',siswa);simpan('absen',absen);segar();
  }catch(x){alert('File cadangan tidak valid')}
};

(async()=>{
  segar();kamera();
  const u='https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13/model';
  try{
    if('serviceWorker' in navigator){await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready}
    await faceapi.nets.tinyFaceDetector.loadFromUri(u);
    await faceapi.nets.faceLandmark68TinyNet.loadFromUri(u);
    await faceapi.nets.faceRecognitionNet.loadFromUri(u);
    siap=true;$('info').textContent='Siap digunakan';
    navigator.storage?.persist?.();
  }catch(e){$('info').textContent='Gagal memuat. Sambungkan internet lalu buka ulang.'}
})();
