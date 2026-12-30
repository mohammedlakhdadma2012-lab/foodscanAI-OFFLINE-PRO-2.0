const photoInput=document.querySelector("#photo");
const preview=document.querySelector("#preview");
const placeholder=document.querySelector("#placeholder");
const camera=document.querySelector("#camera");
const analyzeButton=document.querySelector("#analyze");
const analysisStatus=document.querySelector("#analysisStatus");
const analysisResult=document.querySelector("#analysisResult");
let stream=null;
let imageData=null;

function setImage(dataUrl){
  imageData=dataUrl;
  preview.src=dataUrl;
  preview.hidden=false;
  placeholder.hidden=true;
  camera.hidden=true;
  analyzeButton.disabled=false;
  analysisResult.hidden=true;
  analysisStatus.textContent="Imagen lista para analizar.";
}

document.querySelector("#choosePhoto").addEventListener("click",()=>photoInput.click());
photoInput.addEventListener("change",()=>{
  const file=photoInput.files?.[0];
  if(!file)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)){
    analysisStatus.textContent="Usa una imagen JPG, PNG o WEBP.";return;
  }
  if(file.size>8*1024*1024){analysisStatus.textContent="La imagen debe pesar menos de 8 MB.";return;}
  const reader=new FileReader();
  reader.onload=()=>setImage(reader.result);
  reader.readAsDataURL(file);
});

document.querySelector("#startCamera").addEventListener("click",async()=>{
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error("La cámara necesita una conexión segura HTTPS.");
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
    camera.srcObject=stream;camera.hidden=false;preview.hidden=true;placeholder.hidden=true;
    document.querySelector("#takePhoto").hidden=false;
    document.querySelector("#stopCamera").hidden=false;
    await camera.play();analysisStatus.textContent="Cámara activa.";
  }catch(error){analysisStatus.textContent=error.message||"No se pudo abrir la cámara. Comprueba los permisos o elige una foto.";}
});

function stopCamera(){
  if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}
  camera.srcObject=null;camera.hidden=true;
  document.querySelector("#takePhoto").hidden=true;
  document.querySelector("#stopCamera").hidden=true;
  if(!imageData)placeholder.hidden=false;
}
document.querySelector("#stopCamera").addEventListener("click",stopCamera);
document.querySelector("#takePhoto").addEventListener("click",()=>{
  if(!camera.videoWidth)return;
  const canvas=document.createElement("canvas");
  const scale=Math.min(1,1600/camera.videoWidth);
  canvas.width=Math.round(camera.videoWidth*scale);
  canvas.height=Math.round(camera.videoHeight*scale);
  canvas.getContext("2d").drawImage(camera,0,0,canvas.width,canvas.height);
  setImage(canvas.toDataURL("image/jpeg",.82));stopCamera();
});

analyzeButton.addEventListener("click",async()=>{
  if(!imageData)return;
  analyzeButton.disabled=true;analysisStatus.textContent="Analizando la imagen...";analysisResult.hidden=true;
  try{
    const response=await fetch("/api/analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image:imageData})});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"No se pudo analizar la imagen.");
    analysisResult.textContent=data.result;analysisResult.hidden=false;analysisStatus.textContent="Análisis terminado.";
  }catch(error){analysisStatus.textContent=error.message;}
  finally{analyzeButton.disabled=false;}
});

const chatForm=document.querySelector("#chatForm");
const chatInput=document.querySelector("#chatInput");
const chatMessages=document.querySelector("#chatMessages");
const chatStatus=document.querySelector("#chatStatus");
const history=[];

function addBubble(message,who){
  const element=document.createElement("div");
  element.className="bubble "+who;element.textContent=message;
  chatMessages.appendChild(element);chatMessages.scrollTop=chatMessages.scrollHeight;
}
chatForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const message=chatInput.value.trim();if(!message)return;
  addBubble(message,"user");chatInput.value="";chatStatus.textContent="FoodScanAI está respondiendo...";
  const submit=chatForm.querySelector("button");submit.disabled=true;
  try{
    const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message,history})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo obtener respuesta.");
    addBubble(data.reply,"assistant");
    history.push({role:"user",content:message},{role:"assistant",content:data.reply});
    if(history.length>10)history.splice(0,history.length-10);
    chatStatus.textContent="";
  }catch(error){chatStatus.textContent=error.message;}
  finally{submit.disabled=false;chatInput.focus();}
});
