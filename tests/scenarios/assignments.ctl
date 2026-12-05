# Independent channels on identical CCs, labels, inactive-bank feedback and persistence.
assign 0 0 20 2 Voice
assign 0 1 20 3 Drums
assign 1 0 20 4 Reverb
spin K1 1
expect_out USB B1 14 41
expect_no_out USB B0 14 41
spin K2 1
expect_out USB B2 14 41
out
midi USB B1 14 21
expect val0 33
expect val1 65
expect_no_out USB B1 14 21
midi USB B3 14 35
spin SELECT 1
expect val0 53
spin K1 1
expect_out USB B3 14 36
tap SAVE
expect dirty 0
reboot
expect bank 1
expect val0 54
spin K1 1
expect_out USB B3 14 37
spin SELECT -1
wait 50
shot assignments.png
spin ALGO 5
spin K1 1
expect_out USB B1 14 22
# Channel zero explicitly inherits the general MIDI channel.
assign 0 2 21 0 -
spin K3 1
expect_out USB B5 15 01
tap SAVE
legacy_project
reboot
expect chan 5
expect cc0 20
expect val0 34
# Migrated format 2 follows the global channel again.
spin K1 1
expect_out USB B5 14 23
