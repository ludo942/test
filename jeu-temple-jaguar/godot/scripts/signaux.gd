extends Node
## Autoload « Signaux » : le jeu parle, le HUD, le son et la caméra écoutent.
@warning_ignore_start("unused_signal")
signal chef_change(chef: Aventurier, autre: Aventurier)
signal attente_changee(qui: Aventurier, attend: bool)
signal action_possible(cible: Node, libelle: String)   ## cible null = rien à portée
signal glyphe_tourne(cube: CubeGlyphe, juste: bool)
signal enigme_resolue(origine: Vector3)
signal sceau_charge(ratio: float)
signal braise_changee(porteur: Aventurier, chaleur: float)
signal vie_changee(vies: int, maxi: int)
signal pieces_changees(total: int)
signal jade_trouve(total: int)
signal degat(origine: Vector3)
