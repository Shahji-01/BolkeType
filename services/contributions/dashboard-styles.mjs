export const styles = `
#messages article{padding:20px 0;border-top:1px solid #e3e7ef;overflow-wrap:anywhere}#messages p{white-space:pre-wrap;color:#171e32}#messages .actions{margin:12px 0}#messages a{margin-right:12px}
*{box-sizing:border-box} [hidden]{display:none!important}
:root{--ink:#171e32;--dim:#616c82;--line:#e3e7ef;--blue:#4649d9;--mint:#0e7860}
body{margin:0;background:#f6f7fb;color:var(--ink);font:14px/1.5 "Segoe UI",system-ui,sans-serif;font-variant-numeric:tabular-nums}
a{text-decoration:none;color:var(--blue)}h1,h2,p{margin:0}h1{font-size:30px;letter-spacing:-1.1px;font-weight:650}h2{font-size:17px;letter-spacing:-.45px;font-weight:650}
small,p{color:var(--dim);font-size:13px}p{margin:8px 0 16px}
button,input,select{font:inherit;color:inherit;background:white;border-radius:9px;border:1px solid #dbe0eb;padding:9px 13px;min-width:0}
button,select,a{cursor:pointer}button{font-size:13px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:8px;transition:background .15s}
button:hover{background:#f1f3fe}button:disabled{cursor:default;opacity:.55}input:focus-visible,button:focus-visible,select:focus-visible,a:focus-visible{outline:3px solid #9da4fd;outline-offset:2px}
.primary{color:white;border-color:#393ec8;background:var(--blue);box-shadow:0 2px 4px #404bd42b}.primary:hover{background:#3739c4}
.ico{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
aside{position:fixed;inset:0 auto 0 0;width:222px;display:flex;flex-direction:column;overflow:auto;padding:29px 16px 20px;background:#131932;color:#e6e9ff}
.brand,.brand i{display:flex;align-items:center;gap:11px}.brand{font-size:19px;letter-spacing:-.6px}.brand i{width:34px;height:34px;justify-content:center;gap:2.5px;border-radius:10px;background:linear-gradient(145deg,#949aff,#4649e1);box-shadow:inset 0 1px 1px #ffffff70}
.brand u{width:2.4px;height:7px;background:white;border-radius:3px;transform:skew(-6deg)}.brand u:nth-child(2){height:16px}.brand u:nth-child(3){height:22px}.brand u:nth-child(4){height:13px}
aside .brand{margin:0 10px 32px}aside small{display:block;text-transform:uppercase;letter-spacing:1.4px;font-size:10px;font-weight:700;color:#99a4c7;padding:12px}
aside button,footer a{padding:12px 14px;display:flex;justify-content:flex-start;gap:12px;white-space:nowrap;background:none;border:none;color:#bec6e2;font-weight:500;font-size:14px;width:100%;margin:3px 0}
aside button:hover,footer a:hover{background:#232d50;color:white}aside button.active{background:#323967;color:white;box-shadow:inset 3px 0 #9598ff}
footer{margin-top:auto}footer a{font-size:13px;padding-block:6px}#lock{border-top:1px solid #303a58;margin-top:20px;border-radius:0}
main{margin-left:222px;padding:30px clamp(20px,3.1vw,60px) 50px;max-width:1650px}
header,.row,.actions,#health,.stats span,.pair{display:flex;align-items:center;flex-wrap:wrap;gap:9px}
header,.row,#health,.stats span,.pair{justify-content:space-between}
#health{font-size:13px;color:var(--dim);margin:12px 0}#health button,#all{background:none;border:none;color:var(--blue);padding:7px 0}
#last:before{content:'';display:inline-block;background:#d98b2d;width:8px;height:8px;border-radius:50%;margin-right:8px}#last.fresh:before{background:#16af83}
.stats,.grid{display:grid;gap:16px;margin-bottom:18px}.stats{grid-template-columns:repeat(4,minmax(0,1fr))}.grid{grid-template-columns:minmax(0,1.9fr) minmax(270px,1fr)}
section,.stats button,dialog{background:white;border:1px solid var(--line);border-radius:15px;box-shadow:0 2px 4px #19295504;padding:22px;min-width:0}
.stats button{text-align:left;display:block;padding:18px;color:var(--dim);font-weight:500}.stats button:hover{border-color:#909af7}
.stats strong,#periodTotal{display:block;letter-spacing:-1px;color:var(--ink);font-size:clamp(24px,2vw,34px);font-weight:650;margin:7px 0 1px;overflow-wrap:anywhere}
.stats button:first-child{background:linear-gradient(125deg,#4346cb,#565ee9);color:white;border-color:transparent}.stats button:first-child strong,.stats button:first-child small{color:white}
.stats small{font-size:12px}.stats .ico{opacity:.85}
#periodTotal{display:inline-block;font-size:23px;margin-right:10px}
#chart svg{display:block;width:100%;height:180px;margin-top:9px;overflow:visible}#chart text{font-size:11px;fill:#687288}#chart .hit{fill:transparent;cursor:crosshair}#chart .hit:hover{fill:#6267e91a}
#mix{margin-top:16px}.pair{margin-top:12px;font-size:13px}.pair b{font-weight:600}progress{appearance:none;border:0;border-radius:20px;width:100%;height:7px;overflow:hidden;background:#eff1f7;accent-color:var(--blue)}
progress::-webkit-progress-bar{background:#eff1f7}progress::-webkit-progress-value{background:#6266e7;border-radius:20px}
#filters{margin:16px 0}.find{flex:1;position:relative;min-width:min(270px,100%)}.find svg{position:absolute;left:12px;top:12px;color:var(--dim)}.find input{width:100%;padding-left:37px}select{font-size:13px}
.scroll{overflow:auto}table{border-collapse:collapse;text-align:left;white-space:nowrap;width:100%;font-size:13px}
td,th{border-bottom:1px solid var(--line);padding:13px 12px}th{background:#f7f8fc;color:var(--dim);font-weight:500;font-size:12px}
td:first-child button{border:0;background:transparent;font:13px ui-monospace,Consolas,monospace;color:var(--blue);padding:0}
td:nth-child(3){font-weight:600}tbody tr:hover{background:#fafaff}
.tag{padding:4px 9px;border-radius:30px;font-size:12px;font-weight:600;color:var(--mint);background:#e4f8f1}.warn{color:#9a422c;background:#fff0e8}.neutral{background:#eef0f9;color:#506082}
#paging{margin-top:14px}.note{margin:18px 0}#activity{margin-bottom:20px}#streams .pair,#detail .pair{border-bottom:1px solid var(--line);padding:10px 0;overflow-wrap:anywhere}
#login{margin:12vh auto;width:min(420px,92%);padding:32px}#login h1{margin-top:28px}form{margin:22px 0}form label{display:block;font-size:13px;font-weight:550}form input,form select{display:block;width:100%;margin:6px 0 16px}input[type=checkbox]{display:inline;width:auto;margin-right:9px}form button{width:100%}
dialog{margin:auto 0 auto auto;height:100dvh;max-height:100dvh;width:min(445px,100%);max-width:100%;border-radius:0;padding:28px;color:var(--ink)}dialog::backdrop{background:#10183969}
#msg{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);padding:12px 18px;border-radius:12px;background:#162241;color:white;max-width:90%;z-index:1}#msg.error{background:#912c2c}dialog #msg{position:static;transform:none;max-width:100%}
@media(max-width:1080px){aside{width:180px;padding-inline:9px}main{margin-left:180px}.grid{grid-template-columns:minmax(0,1.45fr) minmax(225px,1fr)}.stats{gap:10px}.stats button{padding:13px}.stats span svg{display:none}}
@media(max-width:900px){aside{position:static;width:auto;padding:14px 16px 6px}aside .brand{margin:0 0 10px}aside small,footer a{display:none}nav{display:flex;overflow:auto;gap:4px}nav button{padding:10px;width:auto}#lock{position:absolute;right:16px;top:8px;width:auto;margin:0;border:0}main{margin:0;padding:21px 16px}}
@media(max-width:700px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.grid{grid-template-columns:minmax(0,1fr)}section{padding:15px}h1{font-size:25px}#last{font-size:12px}#msg{width:90%}td,th{padding-inline:8px}#filters select{flex:1}#health{gap:0}.pair{gap:4px}}
#composer{width:min(540px,100%);overflow-wrap:anywhere}
#letter{display:block;width:100%;border:1px solid var(--line);border-radius:10px;padding:12px;font:15px/1.55 Arial;color:var(--ink);resize:vertical}
.insight-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(310px,100%),1fr));gap:16px}#insights article{background:#f7f9ff;padding:18px;border-radius:16px}#insights .pair{padding:9px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}#insights details,#insights h2{margin:22px 0 10px}#insights summary{cursor:pointer}#insights article h2{margin-top:0}#daily{overflow:auto;max-height:380px}#daily table{width:100%}#ideas .actions{margin-top:12px;overflow-wrap:anywhere;justify-content:space-between}
#mailBody{white-space:pre-wrap;background:#f3f6ff;padding:18px;border-radius:12px;color:var(--ink);font-size:15px;line-height:1.6}
`;
