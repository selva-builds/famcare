# Usage: feedback.py add "<where>" "<feedback>" "<type>" "<from>"   |   feedback.py remove <#> [<#>...]   |   feedback.py list
import sys, datetime
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
P='/Users/selva/famcare/qa/FamCare_Feedback_Temp.xlsx'; F='Arial'
HDR=['#','Date','Where (page or step)','Feedback','Type','From','Status']
thin=Side(style='thin',color='BBBBBB'); B=Border(left=thin,right=thin,top=thin,bottom=thin)
def new():
    wb=Workbook(); ws=wb.active; ws.title='Open feedback'; ws.append(HDR)
    for c in ws[1]: c.font=Font(name=F,bold=True,color='FFFFFF'); c.fill=PatternFill('solid',fgColor='98264A'); c.alignment=Alignment(vertical='center')
    for i,w in enumerate([5,12,28,80,14,10,14]): ws.column_dimensions[chr(65+i)].width=w
    ws.freeze_panes='A2'; return wb
def style(ws):
    for row in ws.iter_rows(min_row=2):
        for c in row: c.font=Font(name=F,size=11); c.alignment=Alignment(wrap_text=True,vertical='top'); c.border=B
try: wb=load_workbook(P)
except FileNotFoundError: wb=new()
ws=wb['Open feedback']; cmd=sys.argv[1]
if cmd=='add':
    n=max([r[0].value for r in ws.iter_rows(min_row=2) if isinstance(r[0].value,int)] or [0])+1
    ws.append([n,datetime.date.today().strftime('%d %b'),sys.argv[2],sys.argv[3],sys.argv[4],sys.argv[5],'Open']); print('added #',n)
elif cmd=='remove':
    gone={int(x) for x in sys.argv[2:]}
    for i in range(ws.max_row,1,-1):
        if ws.cell(i,1).value in gone: ws.delete_rows(i)
    print('removed',sorted(gone))
elif cmd=='list':
    for r in ws.iter_rows(min_row=2,values_only=True): print(r)
style(ws); wb.save(P)
