# Reads the two layouts that are stored in the game program itself and writes data/map.json and data/chart.json.
# Usage: python3 program_tables.py <SLPM_665.69> <web>
import json,os,struct,sys
EXE=open(sys.argv[1],'rb').read(); OUT=os.path.join(sys.argv[2],'data')
MAP,SPOTS,LINKS,COUNT=0x134c10,0x134354,0x134600,42   # places in the file; the last is the number of chart rows
save=lambda n,x: json.dump(x,open(os.path.join(OUT,n),'w'),separators=(',',':'))
# Story map: for every chapter a list of [scene, column, row, last turn], closed by a -1.
maps,at={},MAP
for chapter in range(1,37):
    rows=[]
    while (r:=struct.unpack_from('<4i',EXE,at))[0]!=-1: rows.append(list(r)); at+=16
    maps[str(chapter)]=rows; at+=16
save('map.json',maps)
# Scenario chart: [chapter, up, down, left, right, x, y]. The spots and the neighbours are two tables with the same order.
chart=[]
for i in range(COUNT):
    _,x,y,_=struct.unpack_from('<iffi',EXE,SPOTS+16*i); chart.append([*struct.unpack_from('<5i',EXE,LINKS+20*i),int(x),int(y)])
chart[0]=[0]*7   # row 0 is not a spot
save('chart.json',chart)
print('map scenes',sum(map(len,maps.values())),'chart rows',len(chart))
