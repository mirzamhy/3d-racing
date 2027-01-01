S="$1"; B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"; rm -f $S/pohon/*.png
"$B" -b --factory-startup -P $S/alat/pohon.py -- tree_small_02 mahoni 2.55 70 900 $S/pohon > $S/pohon/a.log 2>&1 &
"$B" -b --factory-startup -P $S/alat/pohon.py -- island_tree_01 angsana 2.3 80 1000 $S/pohon > $S/pohon/c.log 2>&1 &
"$B" -b --factory-startup -P $S/alat/pohon.py -- jacaranda_tree trembesi 0.62 96 1500 $S/pohon > $S/pohon/b.log 2>&1 & wait
grep -hE "gugus|batang|alfa|Error|error" $S/pohon/*.log; ls $S/pohon
