// 확인 창 문구가 제출이면 누르지 않음: clicked=false 이고 주소 칸은 저장되지 않은 채 남아야 함
(async()=>{await window.__pubFill(window.SAMPLE,{});await new Promise(r=>setTimeout(r,800));return "clicked="+(!!window.__cfClicked)+" a="+document.getElementById('addr').value;})()
