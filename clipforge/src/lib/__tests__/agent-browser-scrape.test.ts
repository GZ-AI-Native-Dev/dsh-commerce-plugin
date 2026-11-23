import {describe,it,expect,afterEach} from 'vitest';
import {UNIVERSAL_EXTRACT_JS,buildImagePlan} from '../agent-browser-scrape';
const extract=()=>JSON.parse(window.eval(UNIVERSAL_EXTRACT_JS));
afterEach(()=>{document.head.innerHTML='';document.body.innerHTML='';});
describe('universal browser product extraction',()=>{
 it('uses current product gallery, detail and SKU without empty URLs or recommendations',()=>{
  document.head.innerHTML=`<script type="application/ld+json">${JSON.stringify({'@type':'Product',name:'Current bag',image:['https://cdn.example/main.png','https://cdn.example/main.png'],hasVariant:[{name:'Blue',image:'https://cdn.example/blue.png'}]})}</script>`;
  document.body.innerHTML='<main><div class="description"><img src="https://cdn.example/detail.png"></div><div class="related"><img src="https://cdn.example/unrelated.png"></div></main>';
  const data=extract();expect(data.title).toBe('Current bag');
  expect(buildImagePlan(data).map(i=>i.kind)).toEqual(['gallery','detail','sku']);
  expect(buildImagePlan(data).map(i=>i.url)).toEqual(['https://cdn.example/main.png','https://cdn.example/detail.png','https://cdn.example/blue.png']);
 });
 it('extracts dynamically inserted gallery images, never the page URL',()=>{
  document.body.innerHTML='<main><h1>Rendered product</h1><div class="product-gallery"></div></main>';
  const img=document.createElement('img');img.src='https://cdn.example/rendered.jpg';document.querySelector('.product-gallery')!.append(img);
  expect(extract().gallery).toEqual(['https://cdn.example/rendered.jpg']);
 });
 it('reports verification pages without inventing product data',()=>{
  document.title='Security check';document.body.innerHTML='Verify you are human';
  expect(extract()).toMatchObject({challenged:true,gallery:[]});
 });
});
