package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

/** Approval of a pending Sub Administrator, including the modules they may access. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ApproveAdminRequest {

    private List<String> permissions;
}
