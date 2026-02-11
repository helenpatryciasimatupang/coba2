console.log("APP LOADED");

let takeoutResults = [];

document.getElementById("btnProcess").onclick = processKmz;
document.getElementById("btnCsv").onclick = downloadCSV;

async function loadKmz(file) {
  console.log("Loading:", file.name);

  const zip = await JSZip.loadAsync(file);
  const kmlFile = Object.keys(zip.files).find(f => f.endsWith(".kml"));
  if (!kmlFile) throw "KML tidak ditemukan";

  const kmlText = await zip.files[kmlFile].async("text");
  const dom = new DOMParser().parseFromString(kmlText, "text/xml");

  return togeojson.kml(dom);
}

function isHP(name="") {
  name = name.toUpperCase();
  return name.includes("HP") || name.includes("HOME") || name.includes("HOME-BIZ") || name.includes("NN");
}

function dist(a,b){
  const R=6371000;
  const dLat=(b[1]-a[1])*Math.PI/180;
  const dLon=(b[0]-a[0])*Math.PI/180;
  const x=dLon*Math.cos((a[1]+b[1])*Math.PI/360);
  const y=dLat;
  return Math.sqrt(x*x+y*y)*R;
}

async function processKmz(){
  try{
    takeoutResults=[];

    const survey=document.getElementById("surveyKmz").files[0];
    const design=document.getElementById("designKmz").files[0];

    if(!survey||!design){
      alert("Upload dua KMZ dulu");
      return;
    }

    const sGeo=await loadKmz(survey);
    const dGeo=await loadKmz(design);

    const sHP=sGeo.features.filter(f=>f.geometry?.type==="Point" && isHP(f.properties?.name));
    const dHP=dGeo.features.filter(f=>f.geometry?.type==="Point" && isHP(f.properties?.name));

    console.log("Survey HP:", sHP.length);
    console.log("Design HP:", dHP.length);

    const dPts=dHP.map(f=>({
      c:f.geometry.coordinates,
      fat:f.properties?.FAT_CODE||""
    }));

    sHP.forEach(h=>{
      let ok=false;
      for(const d of dPts){
        if(dist(h.geometry.coordinates,d.c)<=5){
          ok=true; break;
        }
      }
      if(!ok){
        takeoutResults.push({
          HP_NAME:h.properties?.name||"",
          LAT:h.geometry.coordinates[1],
          LON:h.geometry.coordinates[0],
          FAT_CODE:"",
          STATUS:"TAKEOUT"
        });
      }
    });

    render();
  }catch(e){
    console.error(e);
    alert("ERROR, buka F12 → Console");
  }
}

function render(){
  document.getElementById("summary").innerHTML =
    `<b>TAKEOUT:</b> ${takeoutResults.length}`;

  let t=`<table><tr>
  <th>HP</th><th>LAT</th><th>LON</th><th>FAT</th><th>STATUS</th>
  </tr>`;

  takeoutResults.forEach(r=>{
    t+=`<tr>
    <td>${r.HP_NAME}</td>
    <td>${r.LAT}</td>
    <td>${r.LON}</td>
    <td>${r.FAT_CODE}</td>
    <td>${r.STATUS}</td>
    </tr>`;
  });

  t+="</table>";
  document.getElementById("table").innerHTML=t;
}

function downloadCSV(){
  if(!takeoutResults.length){
    alert("Belum ada data");
    return;
  }
  const csv=Papa.unparse(takeoutResults);
  const blob=new Blob([csv],{type:"text/csv"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download="HP_TAKEOUT.csv";
  a.click();
}
