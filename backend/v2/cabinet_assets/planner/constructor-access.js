/* Presentation follows the authenticated account; it never grants API access. */
'use strict';
(function(){
  const canUseProductionTools=account=>Boolean(account?.account_status==='active'&&
    account?.capabilities?.draft_create&&account.roles?.length===1&&
    ['admin','manager'].includes(account.roles[0]));
  const canUseAssistant=account=>Boolean(account?.account_status==='active'&&
    account?.email_verified&&(account?.capabilities?.constructor_edit??account?.capabilities?.draft_create));
  const canExport=account=>account?.capabilities?.constructor_bazis_export??canUseProductionTools(account);
  const canExportExcel=account=>Boolean(account?.capabilities?.constructor_excel_export);
  const canExportAssembly=account=>Boolean(account?.capabilities?.constructor_assembly_pdf);
  const canUseCommercialCut=account=>Boolean(account?.capabilities?.commercial_cut??account?.capabilities?.draft_create);
  const apply=account=>{
    const enabled=canUseProductionTools(account);
    document.body.dataset.constructorAudience=enabled?'staff':'client';
    for(const node of document.querySelectorAll('[data-production-only]'))node.hidden=!enabled;
    for(const node of document.querySelectorAll('[data-bazis-export]'))node.hidden=!canExport(account);
    for(const node of document.querySelectorAll('[data-excel-export]'))node.hidden=!canExportExcel(account);
    for(const node of document.querySelectorAll('[data-assembly-export]'))node.hidden=!canExportAssembly(account);
    for(const node of document.querySelectorAll('[data-commercial-cut]'))node.hidden=!canUseCommercialCut(account);
    return enabled;
  };
  globalThis.MF_CONSTRUCTOR_ACCESS=Object.freeze({canUseProductionTools,canUseAssistant,canExport,canExportExcel,canExportAssembly,canUseCommercialCut,apply});
})();
