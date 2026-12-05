# Two explicit relative encodings; preserve channels, labels and settings across reboot.
assign 0 0 20 2 Voice
control_mode 0 0 1
spin K1 1
expect_out USB B1 14 41
out
spin K1 -1
expect_out USB B1 14 3F
out
spin K1 5
expect_out USB B1 14 45
# Feedback at the endpoint must not prevent further turns in relative mode.
midi USB B1 14 7F
expect val0 127
out
spin K1 1
expect_out USB B1 14 41
expect val0 127
assign 0 1 21 3 Drums
control_mode 0 1 2
spin K2 1
expect_out USB B2 15 01
out
spin K2 -1
expect_out USB B2 15 7F
tap SAVE
reboot
spin K1 -2
expect_out USB B1 14 3E
spin K2 -3
expect_out USB B2 15 7D
wait 50
shot relative.png
# FX edits the CC number as before, not relative movement.
press FX
spin K1 1
release FX
expect cc0 21
spin K1 1
expect_out USB B1 15 41
# Return to absolute mode, honoring the last received absolute feedback.
control_mode 0 0 0
spin K1 -1
expect_out USB B1 15 7E
