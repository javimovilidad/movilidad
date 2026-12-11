import {dateLabel,missing} from './catalog.js';
import {extractReference} from './search.js';
export async function exportAnswer(query,result){
 const {jsPDF}=await import('jspdf');
 const doc=new jsPDF();
 let y=18;
 function block(text,style='normal',size=11){
   doc.setFont('helvetica',style);
   doc.setFontSize(size);
   for(const line of doc.splitTextToSize(text.replaceAll('›','>').replaceAll('·','-'),178)){
     if(y>278){doc.addPage();y=18;}
     doc.text(line,16,y);
     y+=size/2+1;
   }
   y+=3;
 }
 block('NORMA VIAL IA','bold',19);
 block(query,'bold',14);
 block(result.answer||missing);
 if(result.example)block('Ejemplo práctico. '+result.example);
 for(const ref of result.refs){
   block(extractReference(ref),'bold');
   block(ref.item.state+' | Redacción desde '+dateLabel(ref.item.version.date)+' | BOE consultado el '+dateLabel(ref.item.norm.checked));
   block(ref.excerpts.join('\n'));
 }
 doc.save('norma-vial-consulta.pdf');
}
