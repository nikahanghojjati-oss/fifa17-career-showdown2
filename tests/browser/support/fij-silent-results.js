// Fault-injection journey, FIJ_FAULT=silentresults (r101, hunt H1 lead; the #1596 class for the results wait): every listener on
// seasonResults/season_N stays attached and looks healthy, but delivers nothing after its first server copy while
// window.__fijSilentResults is true: no error, no cached copy, just silence. That is how a late or lost delivery of the rival's
// confirm looks to the waiting page. It covers the budget layer's own wait listener as well, because the hook sits in the served
// Firestore module itself (see fij-silent-commit.js). Only the season's shared results document is silenced (not its roles/*
// documents). window.__fijSilenced counts the deliveries held back; window.__fijResultsServed counts the results listeners
// attached now that have delivered a server copy.
(()=>{
  const RESULTS=/\/seasonResults\/season_\d+$/;
  window.__fijSilenced=0;window.__fijResultsServed=0;
  window.__fijWrapListen=(real,args,target)=>{
    const at=args.findIndex((a,i)=>i>0&&(typeof a==="function"||(a&&typeof a==="object"&&typeof a.next==="function")));
    if(!RESULTS.test(String(target||""))||at<0)return real(...args);
    const out=args.slice(),handler=out[at],next=typeof handler==="function"?handler:handler.next.bind(handler);
    let served=false,open=true;
    const onNext=snapshot=>{
      if(served&&window.__fijSilentResults===true){window.__fijSilenced+=1;return;}
      if(!served&&open&&!(snapshot&&snapshot.metadata&&snapshot.metadata.fromCache)){served=true;window.__fijResultsServed+=1;}
      return next(snapshot);
    };
    out[at]=typeof handler==="function"?onNext:{...handler,next:onNext};
    const stop=real(...out);
    return ()=>{if(open){open=false;if(served)window.__fijResultsServed-=1;}return stop();};
  };
})();
